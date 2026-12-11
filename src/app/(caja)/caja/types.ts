export type PedidoItem = {
  id: string
  cantidad: number
  precio_lista: number
  precio_aplicado: number
  producto: { detalle: string; codigo: string } | null
  variante: { nombre: string } | null
}

export type PedidoDescuento = {
  id: string
  nombre: string
  monto_unitario: number
  cantidad: number
}

export type Pedido = {
  id: string
  numero_orden: number
  subtotal: number
  notas: string | null
  fecha_pedido: string
  created_at: string
  vendedor: { nombre: string } | null
  pedido_items: PedidoItem[]
  pedido_descuentos: PedidoDescuento[]
}

export type PedidoCobrado = {
  id: string
  numero_orden: number
  subtotal: number
  total_cobrado: number | null
  cobrado_at: string | null
  created_at: string
  vendedor: { nombre: string } | null
  metodo_pago: { nombre: string } | null
  pedido_items: { id: string }[]
}

export type MetodoPago = {
  id: number
  nombre: string
  ajuste_porcentaje: number
}
