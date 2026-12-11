'use server'

import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'

type PedidoItem = {
  producto_id: number
  variante_id: number | null
  cantidad: number
  precio_lista: number
  precio_aplicado: number
  combo_id: number | null
}

type PedidoDescuento = {
  descuento_id: number
  nombre: string
  monto_unitario: number
  cantidad: number
}

export async function crearPedido(data: {
  items: PedidoItem[]
  descuentos: PedidoDescuento[]
  notas: string
}): Promise<{ numero_orden: number }> {
  const profile = await requireRole(['vendedor', 'admin'])
  const supabase = await createClient()

  if (data.items.length === 0) throw new Error('El pedido no tiene ítems.')
  const subtotalProductos = data.items.reduce((sum, i) => sum + i.precio_aplicado * i.cantidad, 0)
  const subtotalDescuentos = data.descuentos.reduce((sum, d) => sum + d.monto_unitario * d.cantidad, 0)
  const subtotal = Math.max(0, subtotalProductos - subtotalDescuentos)

  const { data: pedido, error } = await supabase
    .from('pedidos')
    .insert({
      vendedor_id: profile.id,
      numero_orden: 0, // trg_pedidos_numero_orden lo reemplaza por el correlativo del día
      subtotal,
      notas: data.notas.trim() || null,
      negocio_id: profile.negocio_id,
    })
    .select('id, numero_orden')
    .single()

  if (error || !pedido) throw new Error('No se pudo crear el pedido.')

  const { error: itemsError } = await supabase
    .from('pedido_items')
    .insert(
      data.items.map(item => ({
        pedido_id: pedido.id,
        producto_id: item.producto_id,
        variante_id: item.variante_id,
        cantidad: item.cantidad,
        precio_lista: item.precio_lista,
        precio_aplicado: item.precio_aplicado,
        combo_id: item.combo_id,
      }))
    )

  if (itemsError) {
    await supabase.from('pedidos').delete().eq('id', pedido.id)
    throw new Error('No se pudieron guardar los ítems del pedido.')
  }

  if (data.descuentos.length > 0) {
    const { error: descError } = await supabase
      .from('pedido_descuentos')
      .insert(
        data.descuentos.map(d => ({
          pedido_id: pedido.id,
          descuento_id: d.descuento_id,
          nombre: d.nombre,
          monto_unitario: d.monto_unitario,
          cantidad: d.cantidad,
        }))
      )

    if (descError) {
      await supabase.from('pedidos').delete().eq('id', pedido.id)
      throw new Error('No se pudieron guardar los descuentos del pedido.')
    }
  }

  return { numero_orden: pedido.numero_orden }
}
