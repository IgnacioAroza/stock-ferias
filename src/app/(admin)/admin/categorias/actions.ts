'use server'

import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

function handleDbError(code: string | undefined): string {
  if (code === '23505') return 'Ya existe una categoría con ese nombre en este nivel.'
  if (code === '23503') return 'No se puede realizar esta acción: hay registros relacionados.'
  return 'Error al guardar. Intentá de nuevo.'
}

export async function createCategoria(data: {
  nombre: string
  parent_id: number | null
  icono: string | null
}) {
  const profile = await requireRole(['admin'])
  const supabase = await createClient()

  let query = supabase
    .from('categorias')
    .select('orden')
    .order('orden', { ascending: false })
    .limit(1)

  if (data.parent_id !== null) {
    query = query.eq('parent_id', data.parent_id)
  } else {
    query = query.is('parent_id', null)
  }

  const { data: siblings } = await query
  const orden = siblings && siblings.length > 0 ? siblings[0].orden + 1 : 0

  const { error } = await supabase.from('categorias').insert({
    nombre: data.nombre.trim(),
    parent_id: data.parent_id,
    icono: data.icono || null,
    orden,
    negocio_id: profile.negocio_id,
  })

  if (error) throw new Error(handleDbError(error.code))
  revalidatePath('/admin/categorias')
}

export async function updateCategoria(
  id: number,
  data: { nombre: string; icono: string | null }
) {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { error } = await supabase
    .from('categorias')
    .update({ nombre: data.nombre.trim(), icono: data.icono || null })
    .eq('id', id)

  if (error) throw new Error(handleDbError(error.code))
  revalidatePath('/admin/categorias')
}

export async function createCategoriaInline(data: {
  nombre: string
  parent_id: number | null
}): Promise<{ id: number; nombre: string; parent_id: number | null; orden: number; activo: boolean }> {
  const profile = await requireRole(['admin'])
  const supabase = await createClient()

  let query = supabase
    .from('categorias')
    .select('orden')
    .order('orden', { ascending: false })
    .limit(1)

  if (data.parent_id !== null) query = query.eq('parent_id', data.parent_id)
  else query = query.is('parent_id', null)

  const { data: siblings } = await query
  const orden = siblings && siblings.length > 0 ? siblings[0].orden + 1 : 0

  const { data: nueva, error } = await supabase
    .from('categorias')
    .insert({ nombre: data.nombre.trim(), parent_id: data.parent_id, orden, negocio_id: profile.negocio_id })
    .select('id, nombre, parent_id, orden, activo')
    .single()

  if (error) throw new Error(handleDbError(error.code))
  revalidatePath('/admin/categorias')
  revalidatePath('/admin/productos')
  return nueva
}

/**
 * Mueve una categoría: la reordena entre hermanas y/o la re-anida bajo otro padre.
 *
 * Devuelve `{ error }` en vez de lanzar una excepción para los errores esperados
 * (validaciones de negocio): en producción, Next.js reemplaza el mensaje de
 * cualquier error lanzado (throw) desde un Server Action por uno genérico sin
 * detalle, así que el cliente nunca vería el mensaje real si se usara throw acá.
 */
export async function moverCategoria(
  id: number,
  nuevoParentId: number | null,
  nuevoIndice: number
): Promise<{ error?: string }> {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { data: todas, error: errFetch } = await supabase
    .from('categorias')
    .select('id, parent_id, orden')

  if (errFetch || !todas) return { error: 'No se pudo leer el árbol de categorías.' }

  const nodo = todas.find((c) => c.id === id)
  if (!nodo) return { error: 'Categoría no encontrada.' }

  if (nuevoParentId === id) {
    return { error: 'Una categoría no puede ser subcategoría de sí misma.' }
  }

  const childrenOf = new Map<number | null, typeof todas>()
  for (const c of todas) {
    const key = c.parent_id
    if (!childrenOf.has(key)) childrenOf.set(key, [])
    childrenOf.get(key)!.push(c)
  }
  for (const lista of childrenOf.values()) lista.sort((a, b) => a.orden - b.orden)

  // No se puede mover dentro de sí misma o de una de sus propias subcategorías (ciclo)
  if (nuevoParentId !== null) {
    let cursor: number | null = nuevoParentId
    const visitados = new Set<number>()
    while (cursor !== null) {
      if (cursor === id) {
        return { error: 'No se puede mover una categoría dentro de sí misma o de una subcategoría propia.' }
      }
      if (visitados.has(cursor)) break
      visitados.add(cursor)
      const padre = todas.find((c) => c.id === cursor)
      cursor = padre?.parent_id ?? null
    }
  }

  // Profundidad máxima: 3 niveles (0, 1, 2)
  function nivelDe(catId: number | null): number {
    let nivel = -1
    let cursor = catId
    const visitados = new Set<number>()
    while (cursor !== null) {
      if (visitados.has(cursor)) break
      visitados.add(cursor)
      nivel++
      const c = todas!.find((x) => x.id === cursor)
      cursor = c?.parent_id ?? null
    }
    return nivel
  }
  function alturaSubarbol(catId: number): number {
    const hijos = childrenOf.get(catId) ?? []
    if (hijos.length === 0) return 0
    return 1 + Math.max(...hijos.map((h) => alturaSubarbol(h.id)))
  }

  const nivelDestino = nuevoParentId === null ? 0 : nivelDe(nuevoParentId) + 1
  const alturaMovida = alturaSubarbol(id)
  if (nivelDestino + alturaMovida > 2) {
    return { error: 'No se puede anidar tan profundo: máximo 3 niveles de categorías.' }
  }

  const cambiaDePadre = nodo.parent_id !== nuevoParentId

  // La categoría destino no puede tener productos asignados directamente (dejaría de ser hoja)
  if (nuevoParentId !== null && cambiaDePadre) {
    const { count, error: errCount } = await supabase
      .from('productos')
      .select('id', { count: 'exact', head: true })
      .eq('categoria_id', nuevoParentId)
      .eq('activo', true)

    if (errCount) return { error: 'No se pudo validar los productos de la categoría destino.' }
    if (count && count > 0) {
      return { error: 'Esa categoría tiene productos asignados directamente: no puede tener subcategorías. Reasigná esos productos primero.' }
    }
  }

  // Recalcular orden de hermanas viejas y nuevas
  const hermanosViejos = (childrenOf.get(nodo.parent_id) ?? []).filter((c) => c.id !== id)
  const hermanosNuevosBase = cambiaDePadre ? (childrenOf.get(nuevoParentId) ?? []) : hermanosViejos

  const hermanosNuevos = [...hermanosNuevosBase]
  const indice = Math.max(0, Math.min(nuevoIndice, hermanosNuevos.length))
  hermanosNuevos.splice(indice, 0, nodo)

  const updates = hermanosNuevos.map((c, idx) => ({ id: c.id, parent_id: nuevoParentId, orden: idx }))
  if (cambiaDePadre) {
    updates.push(...hermanosViejos.map((c, idx) => ({ id: c.id, parent_id: nodo.parent_id, orden: idx })))
  }

  const resultados = await Promise.all(
    updates.map((u) =>
      supabase.from('categorias').update({ parent_id: u.parent_id, orden: u.orden }).eq('id', u.id)
    )
  )
  const fallo = resultados.find((r) => r.error)
  if (fallo?.error) return { error: handleDbError(fallo.error.code) }

  revalidatePath('/admin/categorias')
  revalidatePath('/admin/productos')
  revalidatePath('/vender')
  return {}
}

export async function toggleActivo(id: number, activo: boolean) {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { error } = await supabase
    .from('categorias')
    .update({ activo })
    .eq('id', id)

  if (error) throw new Error(handleDbError(error.code))
  revalidatePath('/admin/categorias')
}

export async function eliminarCategoria(id: number) {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { error } = await supabase.from('categorias').delete().eq('id', id)

  if (error) {
    if (error.code === '23503') {
      throw new Error('No se puede eliminar: tiene productos o subcategorías asignadas. Desactivala en su lugar.')
    }
    throw new Error(handleDbError(error.code))
  }
  revalidatePath('/admin/categorias')
  revalidatePath('/admin/productos')
}
