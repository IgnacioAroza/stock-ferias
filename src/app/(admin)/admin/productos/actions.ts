'use server'

import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

function handleDbError(code: string | undefined, msg = ''): string {
  if (code === '23505') {
    if (msg.includes('codigo')) return 'Ya existe un producto con ese código.'
    if (msg.includes('uq_variante')) return 'Ya existe una variante con ese nombre en este producto.'
    return 'Ya existe un registro con esos datos.'
  }
  if (code === '23503') return 'No se puede realizar esta acción: hay registros relacionados.'
  if (code === '23514') return 'Datos inválidos. Verificá precio y stock según el tipo de producto.'
  return 'Error al guardar. Intentá de nuevo.'
}

export type PromoInput = {
  promo_cantidad_minima: number | null
  promo_tipo: 'descuento_pct' | 'precio_fijo' | null
  promo_valor: number | null
  promo_activo: boolean
}

export type VarianteInput = PromoInput & {
  id?: number
  nombre: string
  precio_venta: number
  costo_unitario: number | null
  stock: number
  activo: boolean
}

export type ProductoInput = PromoInput & {
  codigo: string
  detalle: string
  categoria_id: number | null
  unidad: string
  costo_unitario: number
  tiene_variantes: boolean
  precio_venta: number | null
  stock: number | null
  variantes: VarianteInput[]
}

export async function createProducto(data: ProductoInput): Promise<{ id: number; varianteIds: number[] }> {
  const profile = await requireRole(['admin'])
  const supabase = await createClient()

  const { data: producto, error } = await supabase
    .from('productos')
    .insert({
      codigo: data.codigo.trim().toUpperCase(),
      detalle: data.detalle.trim(),
      categoria_id: data.categoria_id,
      unidad: data.unidad.trim(),
      costo_unitario: data.costo_unitario,
      tiene_variantes: data.tiene_variantes,
      precio_venta: data.tiene_variantes ? null : data.precio_venta,
      stock: data.tiene_variantes ? null : data.stock,
      negocio_id: profile.negocio_id,
      promo_cantidad_minima: data.promo_cantidad_minima,
      promo_tipo: data.promo_tipo,
      promo_valor: data.promo_valor,
      promo_activo: data.promo_activo,
    })
    .select('id')
    .single()

  if (error) throw new Error(handleDbError(error.code, error.message))

  let varianteIds: number[] = []
  if (data.tiene_variantes && data.variantes.length > 0) {
    const { data: nuevasVariantes, error: varError } = await supabase
      .from('producto_variantes')
      .insert(
        data.variantes.map(v => ({
          producto_id: producto.id,
          nombre: v.nombre.trim(),
          precio_venta: v.precio_venta,
          costo_unitario: v.costo_unitario,
          stock: v.stock,
          promo_cantidad_minima: v.promo_cantidad_minima,
          promo_tipo: v.promo_tipo,
          promo_valor: v.promo_valor,
          promo_activo: v.promo_activo,
        }))
      )
      .select('id')
    if (varError) throw new Error(handleDbError(varError.code, varError.message))
    // El orden de las filas devueltas por RETURNING sigue el orden del VALUES insertado.
    varianteIds = (nuevasVariantes ?? []).map(v => v.id)
  }

  revalidatePath('/admin/productos')
  return { id: producto.id, varianteIds }
}

export async function updateProducto(id: number, data: ProductoInput): Promise<{ varianteIds: number[] }> {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { error } = await supabase
    .from('productos')
    .update({
      codigo: data.codigo.trim().toUpperCase(),
      detalle: data.detalle.trim(),
      categoria_id: data.categoria_id,
      unidad: data.unidad.trim(),
      costo_unitario: data.costo_unitario,
      precio_venta: data.tiene_variantes ? null : data.precio_venta,
      // stock no se actualiza aquí — se gestiona via módulo de stock
      promo_cantidad_minima: data.promo_cantidad_minima,
      promo_tipo: data.promo_tipo,
      promo_valor: data.promo_valor,
      promo_activo: data.promo_activo,
    })
    .eq('id', id)

  if (error) throw new Error(handleDbError(error.code, error.message))

  const varianteIds: number[] = []
  if (data.tiene_variantes) {
    for (const v of data.variantes) {
      if (v.id) {
        const { error: varError } = await supabase
          .from('producto_variantes')
          .update({
            nombre: v.nombre.trim(),
            precio_venta: v.precio_venta,
            costo_unitario: v.costo_unitario,
            // stock no se toca — se gestiona via módulo de stock
            activo: v.activo,
            promo_cantidad_minima: v.promo_cantidad_minima,
            promo_tipo: v.promo_tipo,
            promo_valor: v.promo_valor,
            promo_activo: v.promo_activo,
          })
          .eq('id', v.id)
        if (varError) throw new Error(handleDbError(varError.code, varError.message))
        varianteIds.push(v.id)
      } else {
        const { data: nueva, error: varError } = await supabase
          .from('producto_variantes')
          .insert({
            producto_id: id,
            nombre: v.nombre.trim(),
            precio_venta: v.precio_venta,
            costo_unitario: v.costo_unitario,
            stock: v.stock,
            promo_cantidad_minima: v.promo_cantidad_minima,
            promo_tipo: v.promo_tipo,
            promo_valor: v.promo_valor,
            promo_activo: v.promo_activo,
          })
          .select('id')
          .single()
        if (varError) throw new Error(handleDbError(varError.code, varError.message))
        varianteIds.push(nueva.id)
      }
    }
  }

  revalidatePath('/admin/productos')
  return { varianteIds }
}

export async function toggleProductoActivo(id: number, activo: boolean) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.from('productos').update({ activo }).eq('id', id)
  if (error) throw new Error(handleDbError(error.code))
  revalidatePath('/admin/productos')
}

export async function eliminarProducto(id: number) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.rpc('fn_eliminar_producto', { p_producto_id: id })
  if (error) throw new Error(error.message)
  revalidatePath('/admin/productos')
}

export async function crearVariante(
  productoId: number,
  data: Pick<VarianteInput, 'nombre' | 'precio_venta' | 'costo_unitario' | 'stock'>
): Promise<{ id: number }> {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { data: variante, error } = await supabase
    .from('producto_variantes')
    .insert({
      producto_id: productoId,
      nombre: data.nombre.trim(),
      precio_venta: data.precio_venta,
      costo_unitario: data.costo_unitario,
      stock: data.stock,
    })
    .select('id')
    .single()

  if (error) throw new Error(handleDbError(error.code, error.message))
  revalidatePath('/admin/productos')
  return { id: variante.id }
}

export async function eliminarVariante(id: number) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.rpc('fn_eliminar_variante', { p_variante_id: id })
  if (error) throw new Error(error.message)
  revalidatePath('/admin/productos')
}

export async function actualizarFotoProducto(id: number, fotoUrl: string | null) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.from('productos').update({ foto_url: fotoUrl }).eq('id', id)
  if (error) throw new Error('No se pudo guardar la foto.')
  revalidatePath('/admin/productos')
  revalidatePath(`/admin/productos/${id}`)
}

export async function actualizarFotoVariante(varianteId: number, fotoUrl: string | null) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase
    .from('producto_variantes')
    .update({ foto_url: fotoUrl })
    .eq('id', varianteId)
  if (error) throw new Error('No se pudo guardar la foto de la variante.')
  revalidatePath('/admin/productos')
}
