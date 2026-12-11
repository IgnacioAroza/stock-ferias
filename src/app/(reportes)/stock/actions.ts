'use server'

import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function registrarMovimiento(
  tipo: 'ingreso' | 'ajuste' | 'merma',
  productoId: number,
  varianteId: number | null,
  cantidad: number, // ya con signo: + entra, - sale
  motivo: string
) {
  const profile = await requireRole(['admin', 'cajero'])
  const supabase = await createClient()

  // Leer stock actual y validar que no quede negativo
  if (varianteId) {
    const { data } = await supabase
      .from('producto_variantes')
      .select('stock')
      .eq('id', varianteId)
      .single()
    const nuevoStock = (data?.stock ?? 0) + cantidad
    if (nuevoStock < 0)
      throw new Error(`Stock insuficiente. Stock actual: ${data?.stock ?? 0}`)

    const { error: movError } = await supabase
      .from('movimientos_stock')
      .insert({ tipo, producto_id: productoId, variante_id: varianteId, cantidad, motivo: motivo.trim() || null, usuario_id: profile.id })
    if (movError) throw new Error(movError.message)

    const { error: updError } = await supabase.from('producto_variantes').update({ stock: nuevoStock }).eq('id', varianteId)
    if (updError) throw new Error(updError.message)
  } else {
    const { data } = await supabase
      .from('productos')
      .select('stock')
      .eq('id', productoId)
      .single()
    const nuevoStock = (data?.stock ?? 0) + cantidad
    if (nuevoStock < 0)
      throw new Error(`Stock insuficiente. Stock actual: ${data?.stock ?? 0}`)

    const { error: movError } = await supabase
      .from('movimientos_stock')
      .insert({ tipo, producto_id: productoId, variante_id: null, cantidad, motivo: motivo.trim() || null, usuario_id: profile.id })
    if (movError) throw new Error(movError.message)

    const { error: updError } = await supabase.from('productos').update({ stock: nuevoStock }).eq('id', productoId)
    if (updError) throw new Error(updError.message)
  }

  revalidatePath('/stock')
  revalidatePath('/admin/productos')
}
