'use server'

import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

function handleDbError(code: string | undefined, msg = ''): string {
  if (code === '23505') return 'Ya existe un descuento con ese código.'
  if (code === '23503') return 'No se puede eliminar: el descuento tiene ventas registradas. Desactivalo en su lugar.'
  if (code === '23514') return 'Datos inválidos. Verificá el tipo y el valor del descuento.'
  return msg || 'Error al guardar. Intentá de nuevo.'
}

export type DescuentoInput = {
  codigo: string
  nombre: string
  tipo: 'porcentaje' | 'monto_fijo'
  valor: number
  activo: boolean
}

export async function createDescuento(data: DescuentoInput): Promise<{ id: number }> {
  const profile = await requireRole(['admin'])
  const supabase = await createClient()

  const { data: descuento, error } = await supabase
    .from('descuentos')
    .insert({
      codigo: data.codigo.trim().toUpperCase(),
      nombre: data.nombre.trim(),
      tipo: data.tipo,
      valor: data.valor,
      activo: data.activo,
      negocio_id: profile.negocio_id,
    })
    .select('id')
    .single()

  if (error) throw new Error(handleDbError(error.code, error.message))
  revalidatePath('/admin/descuentos')
  return { id: descuento.id }
}

export async function updateDescuento(id: number, data: DescuentoInput) {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { error } = await supabase
    .from('descuentos')
    .update({
      codigo: data.codigo.trim().toUpperCase(),
      nombre: data.nombre.trim(),
      tipo: data.tipo,
      valor: data.valor,
      activo: data.activo,
    })
    .eq('id', id)

  if (error) throw new Error(handleDbError(error.code, error.message))
  revalidatePath('/admin/descuentos')
}

export async function toggleDescuentoActivo(id: number, activo: boolean) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.from('descuentos').update({ activo }).eq('id', id)
  if (error) throw new Error(handleDbError(error.code))
  revalidatePath('/admin/descuentos')
}

export async function eliminarDescuento(id: number) {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { error } = await supabase.from('descuentos').delete().eq('id', id)
  if (error) throw new Error(handleDbError(error.code, error.message))
  revalidatePath('/admin/descuentos')
}
