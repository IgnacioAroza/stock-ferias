type Movimiento = {
  created_at: string
  tipo: 'venta' | 'cancelacion_venta' | 'ingreso' | 'ajuste' | 'merma'
  cantidad: number
  motivo: string | null
  producto_nombre: string
  variante_nombre: string | null
  usuario_nombre: string | null
}

const TIPO_LABEL: Record<Movimiento['tipo'], string> = {
  venta: 'Venta',
  cancelacion_venta: 'Reversión',
  ingreso: 'Ingreso',
  ajuste: 'Ajuste',
  merma: 'Merma',
}

function fmtFechaHora(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function buildStockRows(movimientos: Movimiento[]) {
  return movimientos.map(m => ({
    'Fecha y hora': fmtFechaHora(m.created_at),
    Tipo: TIPO_LABEL[m.tipo],
    Producto: m.producto_nombre,
    Variante: m.variante_nombre ?? '',
    Cantidad: m.cantidad,
    Usuario: m.usuario_nombre ?? '',
    Motivo: m.motivo ?? '',
  }))
}
