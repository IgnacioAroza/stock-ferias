'use server'

import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

function handleDbError(code: string | undefined, msg = ''): string {
  if (code === '23505') return 'Ese producto/variante ya está agregado al combo.'
  if (code === '23503') return 'No se puede realizar esta acción: hay registros relacionados.'
  if (code === '23514') return 'Datos inválidos. Verificá el precio y los ítems del combo.'
  return msg || 'Error al guardar. Intentá de nuevo.'
}

export type ComboItemInput = {
  producto_id: number
  variante_id: number | null
  cantidad: number
}

export type ComboInput = {
  nombre: string
  precio: number
  activo: boolean
  items: ComboItemInput[]
}

export async function createCombo(data: ComboInput): Promise<{ id: number }> {
  const profile = await requireRole(['admin'])
  const supabase = await createClient()

  if (data.items.length < 2) throw new Error('Un combo necesita al menos 2 ítems.')

  const { data: combo, error } = await supabase
    .from('combos')
    .insert({
      nombre: data.nombre.trim(),
      precio: data.precio,
      activo: data.activo,
      negocio_id: profile.negocio_id,
    })
    .select('id')
    .single()

  if (error) throw new Error(handleDbError(error.code, error.message))

  const { error: itemsError } = await supabase
    .from('combo_items')
    .insert(data.items.map(i => ({
      combo_id: combo.id,
      producto_id: i.producto_id,
      variante_id: i.variante_id,
      cantidad: i.cantidad,
    })))

  if (itemsError) {
    await supabase.from('combos').delete().eq('id', combo.id)
    throw new Error(handleDbError(itemsError.code, itemsError.message))
  }

  revalidatePath('/admin/combos')
  return { id: combo.id }
}

export async function updateCombo(id: number, data: ComboInput) {
  await requireRole(['admin'])
  const supabase = await createClient()

  if (data.items.length < 2) throw new Error('Un combo necesita al menos 2 ítems.')

  const { error } = await supabase
    .from('combos')
    .update({
      nombre: data.nombre.trim(),
      precio: data.precio,
      activo: data.activo,
    })
    .eq('id', id)

  if (error) throw new Error(handleDbError(error.code, error.message))

  const { error: delError } = await supabase.from('combo_items').delete().eq('combo_id', id)
  if (delError) throw new Error(handleDbError(delError.code, delError.message))

  const { error: itemsError } = await supabase
    .from('combo_items')
    .insert(data.items.map(i => ({
      combo_id: id,
      producto_id: i.producto_id,
      variante_id: i.variante_id,
      cantidad: i.cantidad,
    })))

  if (itemsError) throw new Error(handleDbError(itemsError.code, itemsError.message))

  revalidatePath('/admin/combos')
  revalidatePath(`/admin/combos/${id}`)
}

export async function toggleComboActivo(id: number, activo: boolean) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.from('combos').update({ activo }).eq('id', id)
  if (error) throw new Error(handleDbError(error.code))
  revalidatePath('/admin/combos')
}

export async function eliminarCombo(id: number) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.rpc('fn_eliminar_combo', { p_combo_id: id })
  if (error) throw new Error(error.message)
  revalidatePath('/admin/combos')
}
