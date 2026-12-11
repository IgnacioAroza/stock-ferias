import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import ReportesFilterBar from './ReportesFilterBar'
import ReportesTable from './ReportesTable'
import ExportButtons from '@/components/ExportButtons'
import { buildReportesRows } from './buildRows'
import type { PedidoReporte, Vendedor, MetodoPago } from './types'

const SELECT = `
  id, numero_orden, fecha_pedido, cobrado_at, cancelado_at, estado,
  subtotal, ajuste_porcentaje_aplicado, total_cobrado,
  vendedor:profiles!vendedor_id(nombre),
  cajero:profiles!cajero_id(nombre),
  metodo_pago:metodos_pago(nombre),
  pedido_items(id)
`

function fmt(n: number) {
  return `$${n.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{
    desde?: string
    hasta?: string
    vendedor_id?: string
    metodo_id?: string
    estado?: string
  }>
}) {
  const params = await searchParams
  const today = new Date().toISOString().split('T')[0]
  const desde = params.desde ?? today
  const hasta = params.hasta ?? today

  const supabase = await createClient()

  const [{ data: vendedoresRaw }, { data: metodosRaw }] = await Promise.all([
    supabase.from('profiles').select('id, nombre').eq('rol', 'vendedor').eq('activo', true).order('nombre'),
    supabase.from('metodos_pago').select('id, nombre').eq('activo', true).order('orden'),
  ])

  const vendedores: Vendedor[] = (vendedoresRaw ?? []) as Vendedor[]
  const metodos: MetodoPago[] = (metodosRaw ?? []) as MetodoPago[]

  let query = supabase
    .from('pedidos')
    .select(SELECT)
    .gte('fecha_pedido', desde)
    .lte('fecha_pedido', hasta)
    .order('fecha_pedido', { ascending: false })
    .order('numero_orden', { ascending: false })
    .limit(500)

  if (params.estado && params.estado !== 'all') {
    query = query.eq('estado', params.estado)
  }
  if (params.vendedor_id && params.vendedor_id !== 'all') {
    query = query.eq('vendedor_id', params.vendedor_id)
  }
  if (params.metodo_id && params.metodo_id !== 'all') {
    query = query.eq('metodo_pago_id', Number(params.metodo_id))
  }

  const { data } = await query
  const pedidos: PedidoReporte[] = (data ?? []) as unknown as PedidoReporte[]

  const cobrados = pedidos.filter(p => p.estado === 'cobrado')
  const cancelados = pedidos.filter(p => p.estado === 'cancelado')
  const totalIngresos = cobrados.reduce((s, p) => s + (p.total_cobrado ?? 0), 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Reportes</h1>
          <p className="mt-0.5 text-sm text-zinc-500">Historial detallado de ventas</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Suspense fallback={<div className="h-9" />}>
            <ReportesFilterBar vendedores={vendedores} metodos={metodos} />
          </Suspense>
          <ExportButtons
            rows={buildReportesRows(pedidos)}
            filename="reportes_ventas"
            pdfTitle="Historial de Ventas — Sistema de Ventas"
          />
        </div>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-xs text-zinc-500">Cobrados</p>
          <p className="mt-1 text-2xl font-bold text-zinc-100">{cobrados.length}</p>
          <p className="mt-0.5 text-xs font-medium text-orange-400">{fmt(totalIngresos)}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-xs text-zinc-500">Cancelados</p>
          <p className="mt-1 text-2xl font-bold text-zinc-100">{cancelados.length}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-xs text-zinc-500">Total mostrados</p>
          <p className="mt-1 text-2xl font-bold text-zinc-100">{pedidos.length}</p>
          <p className="mt-0.5 text-xs text-zinc-600">máx. 500 por consulta</p>
        </div>
      </div>

      {/* Table */}
      <ReportesTable pedidos={pedidos} />
    </div>
  )
}
