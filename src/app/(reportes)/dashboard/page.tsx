import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import VentasBarChart from './VentasHoraChart'
import MetodoPagoChart from './MetodoPagoChart'
import DateFilterBar from './DateFilterBar'
import type { BarPoint } from './VentasHoraChart'
import type { MetodoSlice } from './MetodoPagoChart'

const SELECT = `
  id, total_cobrado, cobrado_at, fecha_pedido,
  vendedor:profiles!vendedor_id(nombre),
  metodo_pago:metodos_pago(nombre),
  pedido_items(cantidad, producto:productos(detalle))
`

function fmt(n: number) {
  return `$${n.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
}

function dateLabel(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

function shortDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
  })
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>
}) {
  const params = await searchParams
  const today = new Date().toISOString().split('T')[0]
  const desde = params.desde ?? today
  const hasta = params.hasta ?? today
  const isSingleDay = desde === hasta

  const supabase = await createClient()

  const [{ data: cobrados }, { count: pendientes }] = await Promise.all([
    supabase
      .from('pedidos')
      .select(SELECT)
      .eq('estado', 'cobrado')
      .gte('fecha_pedido', desde)
      .lte('fecha_pedido', hasta),
    supabase
      .from('pedidos')
      .select('*', { count: 'exact', head: true })
      .eq('estado', 'pendiente'),
  ])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const list: any[] = cobrados ?? []

  // KPIs
  const totalIngresos = list.reduce((s, p) => s + (p.total_cobrado ?? 0), 0)
  const ticketPromedio = list.length > 0 ? totalIngresos / list.length : 0
  const productosVendidos = list
    .flatMap((p) => p.pedido_items ?? [])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .reduce((s: number, i: any) => s + (i.cantidad ?? 0), 0)

  // Bar chart: por hora (día único) o por día (rango)
  let barData: BarPoint[]
  let barTitle: string

  if (isSingleDay) {
    barTitle = 'Ventas por hora'
    barData = Array.from({ length: 15 }, (_, i) => ({ label: `${i + 7}h`, total: 0 }))
    list.forEach((p) => {
      if (p.cobrado_at) {
        const utcH = new Date(p.cobrado_at).getUTCHours()
        const localH = (utcH - 3 + 24) % 24
        const idx = localH - 7
        if (idx >= 0 && idx < 15) barData[idx].total += p.total_cobrado ?? 0
      }
    })
  } else {
    barTitle = 'Ventas por día'
    const diasMap: Record<string, number> = {}
    list.forEach((p) => {
      if (p.fecha_pedido) {
        diasMap[p.fecha_pedido] = (diasMap[p.fecha_pedido] ?? 0) + (p.total_cobrado ?? 0)
      }
    })
    barData = []
    const cursor = new Date(desde + 'T12:00:00')
    const end = new Date(hasta + 'T12:00:00')
    while (cursor <= end) {
      const key = cursor.toISOString().split('T')[0]
      barData.push({ label: shortDate(key), total: diasMap[key] ?? 0 })
      cursor.setDate(cursor.getDate() + 1)
    }
  }

  // Métodos de pago
  const metodoMap: Record<string, number> = {}
  list.forEach((p) => {
    const nombre = p.metodo_pago?.nombre ?? 'Sin método'
    metodoMap[nombre] = (metodoMap[nombre] ?? 0) + (p.total_cobrado ?? 0)
  })
  const metodosData: MetodoSlice[] = Object.entries(metodoMap).map(([nombre, total]) => ({ nombre, total }))

  // Top 5 productos
  const prodMap: Record<string, number> = {}
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  list.flatMap((p) => p.pedido_items ?? []).forEach((i: any) => {
    const nombre = i.producto?.detalle ?? 'Sin nombre'
    prodMap[nombre] = (prodMap[nombre] ?? 0) + (i.cantidad ?? 0)
  })
  const topProductos = Object.entries(prodMap).sort((a, b) => b[1] - a[1]).slice(0, 5)

  // Por vendedor
  const vendMap: Record<string, { count: number; total: number }> = {}
  list.forEach((p) => {
    const nombre = p.vendedor?.nombre ?? 'Sin asignar'
    if (!vendMap[nombre]) vendMap[nombre] = { count: 0, total: 0 }
    vendMap[nombre].count += 1
    vendMap[nombre].total += p.total_cobrado ?? 0
  })
  const vendedores = Object.entries(vendMap).sort((a, b) => b[1].total - a[1].total)

  const periodoLabel = isSingleDay
    ? dateLabel(desde)
    : `${shortDate(desde)} → ${shortDate(hasta)}`

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Dashboard</h1>
          <p className="mt-0.5 text-sm capitalize text-zinc-500">{periodoLabel}</p>
        </div>
        <Suspense fallback={<div className="h-9" />}>
          <DateFilterBar />
        </Suspense>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KPICard
          title="Ingresos"
          value={fmt(totalIngresos)}
          sub={`${list.length} pedido${list.length !== 1 ? 's' : ''} cobrado${list.length !== 1 ? 's' : ''}`}
        />
        <KPICard title="Pendientes" value={String(pendientes ?? 0)} sub="en espera ahora" />
        <KPICard title="Unidades vendidas" value={String(productosVendidos)} sub="ítems totales" />
        <KPICard title="Ticket promedio" value={fmt(ticketPromedio)} sub="por pedido" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <p className="mb-4 text-sm font-medium text-zinc-300">{barTitle}</p>
          <VentasBarChart data={barData} />
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <p className="mb-4 text-sm font-medium text-zinc-300">Métodos de pago</p>
          <MetodoPagoChart data={metodosData} />
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <p className="mb-4 text-sm font-medium text-zinc-300">Top productos</p>
          {topProductos.length === 0 ? (
            <p className="text-sm text-zinc-600">Sin ventas en el período</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-zinc-500">
                  <th className="pb-2 text-left font-normal">Producto</th>
                  <th className="pb-2 text-right font-normal">Uds.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {topProductos.map(([nombre, cant]) => (
                  <tr key={nombre}>
                    <td className="max-w-[200px] truncate py-2 text-zinc-300">{nombre}</td>
                    <td className="py-2 text-right text-zinc-400">{cant}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <p className="mb-4 text-sm font-medium text-zinc-300">Por vendedor</p>
          {vendedores.length === 0 ? (
            <p className="text-sm text-zinc-600">Sin ventas en el período</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-zinc-500">
                  <th className="pb-2 text-left font-normal">Vendedor</th>
                  <th className="pb-2 text-right font-normal">Pedidos</th>
                  <th className="pb-2 text-right font-normal">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {vendedores.map(([nombre, { count, total }]) => (
                  <tr key={nombre}>
                    <td className="py-2 text-zinc-300">{nombre}</td>
                    <td className="py-2 text-right text-zinc-400">{count}</td>
                    <td className="py-2 text-right font-medium text-orange-400">{fmt(total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

function KPICard({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <p className="text-xs text-zinc-500">{title}</p>
      <p className="mt-1 text-2xl font-bold text-zinc-100">{value}</p>
      <p className="mt-0.5 text-xs text-zinc-600">{sub}</p>
    </div>
  )
}
