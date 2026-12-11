import type { PedidoReporte } from './types'

function fmtDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR')
}

function fmtTime(iso: string) {
  const d = new Date(iso)
  const h = String((d.getUTCHours() - 3 + 24) % 24).padStart(2, '0')
  const m = String(d.getUTCMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

export function buildReportesRows(pedidos: PedidoReporte[]) {
  return pedidos.map(p => ({
    'N° Orden': p.numero_orden ?? '',
    Fecha: fmtDate(p.fecha_pedido),
    'Hora cobro': p.cobrado_at ? fmtTime(p.cobrado_at) : '',
    Vendedor: p.vendedor?.nombre ?? '',
    Cajero: p.cajero?.nombre ?? '',
    Ítems: p.pedido_items.length,
    Subtotal: p.subtotal,
    'Ajuste %': p.ajuste_porcentaje_aplicado ?? '',
    Total: p.total_cobrado ?? '',
    'Método de pago': p.metodo_pago?.nombre ?? '',
    Estado: p.estado,
  }))
}
