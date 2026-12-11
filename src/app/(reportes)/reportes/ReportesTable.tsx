'use client'

import { useState } from 'react'
import type { PedidoReporte } from './types'

const PAGE_SIZE = 20

const ESTADO_BADGE: Record<string, string> = {
  cobrado: 'bg-green-400/10 text-green-400 border-green-400/20',
  cancelado: 'bg-red-400/10 text-red-400 border-red-400/20',
  pendiente: 'bg-yellow-400/10 text-yellow-400 border-yellow-400/20',
}

function fmt(n: number) {
  return `$${n.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
}

function fmtDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function fmtTime(iso: string) {
  const d = new Date(iso)
  const h = String((d.getUTCHours() - 3 + 24) % 24).padStart(2, '0')
  const m = String(d.getUTCMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

export default function ReportesTable({ pedidos }: { pedidos: PedidoReporte[] }) {
  const [page, setPage] = useState(0)
  const total = pedidos.length
  const pages = Math.ceil(total / PAGE_SIZE)
  const slice = pedidos.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  if (total === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 py-16 text-center text-sm text-zinc-600">
        Sin resultados para los filtros seleccionados
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/50">
            <tr className="text-xs text-zinc-500">
              <th className="px-4 py-3 text-left font-normal">N° orden</th>
              <th className="px-4 py-3 text-left font-normal">Fecha</th>
              <th className="px-4 py-3 text-left font-normal">Hora cobro</th>
              <th className="px-4 py-3 text-left font-normal">Vendedor</th>
              <th className="px-4 py-3 text-left font-normal">Cajero</th>
              <th className="px-4 py-3 text-right font-normal">Ítems</th>
              <th className="px-4 py-3 text-right font-normal">Subtotal</th>
              <th className="px-4 py-3 text-right font-normal">Ajuste</th>
              <th className="px-4 py-3 text-right font-normal">Total</th>
              <th className="px-4 py-3 text-left font-normal">Método</th>
              <th className="px-4 py-3 text-left font-normal">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800 bg-zinc-900">
            {slice.map(p => (
              <tr key={p.id} className="transition hover:bg-zinc-800/50">
                <td className="px-4 py-3 font-mono text-orange-400">
                  #{p.numero_orden ?? '—'}
                </td>
                <td className="px-4 py-3 text-zinc-300">{fmtDate(p.fecha_pedido)}</td>
                <td className="px-4 py-3 text-zinc-400">
                  {p.cobrado_at ? fmtTime(p.cobrado_at) : '—'}
                </td>
                <td className="px-4 py-3 text-zinc-300">{p.vendedor?.nombre ?? '—'}</td>
                <td className="px-4 py-3 text-zinc-400">{p.cajero?.nombre ?? '—'}</td>
                <td className="px-4 py-3 text-right text-zinc-400">{p.pedido_items.length}</td>
                <td className="px-4 py-3 text-right text-zinc-400">{fmt(p.subtotal)}</td>
                <td className="px-4 py-3 text-right text-zinc-400">
                  {p.ajuste_porcentaje_aplicado != null
                    ? `${p.ajuste_porcentaje_aplicado > 0 ? '+' : ''}${p.ajuste_porcentaje_aplicado}%`
                    : '—'}
                </td>
                <td className="px-4 py-3 text-right font-medium text-orange-400">
                  {p.total_cobrado != null ? fmt(p.total_cobrado) : '—'}
                </td>
                <td className="px-4 py-3 text-zinc-400">{p.metodo_pago?.nombre ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-md border px-2 py-0.5 text-xs ${ESTADO_BADGE[p.estado]}`}>
                    {p.estado}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-zinc-500">
          <span>{total} resultados · página {page + 1} de {pages}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="rounded-lg border border-zinc-700 px-3 py-1 text-xs transition hover:border-zinc-500 disabled:opacity-30"
            >
              ← Anterior
            </button>
            <button
              onClick={() => setPage(p => Math.min(pages - 1, p + 1))}
              disabled={page === pages - 1}
              className="rounded-lg border border-zinc-700 px-3 py-1 text-xs transition hover:border-zinc-500 disabled:opacity-30"
            >
              Siguiente →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
