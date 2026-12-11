'use server'

import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'

type CobrarResult =
  | { ok: true }
  | { ok: false; message: string }

export async function cobrarPedido(data: {
  pedidoId: string
  metodoPagoId: number
  ajustePorcentaje: number
  totalCobrado: number
}): Promise<CobrarResult> {
  const profile = await requireRole(['cajero', 'admin'])
  const supabase = await createClient()

  // Pre-validar stock antes de que el trigger lo intente descontar
  const { data: items } = await supabase
    .from('pedido_items')
    .select(`
      cantidad, producto_id, variante_id,
      producto:productos(detalle, stock),
      variante:producto_variantes(nombre, stock)
    `)
    .eq('pedido_id', data.pedidoId)

  for (const item of items ?? []) {
    const prod = item.producto as unknown as { detalle: string; stock: number | null } | null
    const variante = item.variante as unknown as { nombre: string; stock: number } | null
    const stockActual = variante ? variante.stock : (prod?.stock ?? 0)
    const nombre = variante ? `${prod?.detalle} — ${variante.nombre}` : (prod?.detalle ?? 'Producto')

    if (stockActual < item.cantidad) {
      return {
        ok: false,
        message: `Sin stock: ${nombre} (disponible: ${stockActual}, pedido: ${item.cantidad})`,
      }
    }
  }

  const { data: updated, error } = await supabase
    .from('pedidos')
    .update({
      estado: 'cobrado',
      metodo_pago_id: data.metodoPagoId,
      ajuste_porcentaje_aplicado: data.ajustePorcentaje,
      total_cobrado: data.totalCobrado,
      cajero_id: profile.id,
      cobrado_at: new Date().toISOString(),
    })
    .eq('id', data.pedidoId)
    .eq('estado', 'pendiente')
    .select('id')

  if (error) return { ok: false, message: `Error al cobrar: ${error.message}` }
  if (!updated || updated.length === 0) return { ok: false, message: 'El pedido ya no está disponible para cobrar.' }

  return { ok: true }
}

export async function cancelarPedido(data: {
  pedidoId: string
  motivo: string
}) {
  await requireRole(['cajero', 'admin'])
  const supabase = await createClient()

  const { error } = await supabase
    .from('pedidos')
    .update({
      estado: 'cancelado',
      cancelado_at: new Date().toISOString(),
      cancelado_motivo: data.motivo.trim() || null,
    })
    .eq('id', data.pedidoId)
    .in('estado', ['pendiente', 'cobrado'])

  if (error) throw new Error('No se pudo cancelar el pedido.')
}
