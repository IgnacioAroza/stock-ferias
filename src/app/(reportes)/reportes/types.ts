export type PedidoReporte = {
  id: string
  numero_orden: number | null
  fecha_pedido: string
  cobrado_at: string | null
  cancelado_at: string | null
  estado: 'pendiente' | 'cobrado' | 'cancelado'
  subtotal: number
  ajuste_porcentaje_aplicado: number | null
  total_cobrado: number | null
  vendedor: { nombre: string } | null
  cajero: { nombre: string } | null
  metodo_pago: { nombre: string } | null
  pedido_items: { id: string }[]
}

export type Vendedor = { id: string; nombre: string }
export type MetodoPago = { id: number; nombre: string }
