'use server'

import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

export async function updateMetodoPago(id: number, nombre: string, ajuste_porcentaje: number) {
  await requireRole(['admin', 'cajero'])
  const supabase = await createClient()

  const { error } = await supabase
    .from('metodos_pago')
    .update({ nombre: nombre.trim(), ajuste_porcentaje })
    .eq('id', id)

  if (error) throw new Error('No se pudo guardar el método de pago.')
  revalidatePath('/metodos-pago')
}

export async function toggleMetodoPago(id: number, activo: boolean) {
  await requireRole(['admin', 'cajero'])
  const supabase = await createClient()

  const { error } = await supabase
    .from('metodos_pago')
    .update({ activo })
    .eq('id', id)

  if (error) throw new Error('No se pudo actualizar el método de pago.')
  revalidatePath('/metodos-pago')
}

export async function createMetodoPago(nombre: string, ajuste_porcentaje: number) {
  const profile = await requireRole(['admin', 'cajero'])
  const supabase = await createClient()

  // Calcular el próximo orden
  const { data: last } = await supabase
    .from('metodos_pago')
    .select('orden')
    .order('orden', { ascending: false })
    .limit(1)
    .single()

  const orden = last ? last.orden + 1 : 1

  const { error } = await supabase
    .from('metodos_pago')
    .insert({ nombre: nombre.trim(), ajuste_porcentaje, orden, negocio_id: profile.negocio_id })

  if (error) {
    if (error.code === '23505') throw new Error('Ya existe un método con ese nombre.')
    throw new Error('No se pudo crear el método de pago.')
  }
  revalidatePath('/metodos-pago')
}
