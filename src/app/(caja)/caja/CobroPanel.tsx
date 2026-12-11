'use client'

import { useState } from 'react'
import type { Pedido, MetodoPago } from './types'
import Button from '@/components/Button'

function fmt(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function padOrden(n: number) {
  return String(n).padStart(3, '0')
}

type Props = {
  pedido: Pedido
  metodosPago: MetodoPago[]
  isPending: boolean
  error: string | null
  onCobrar: (metodoPagoId: number, ajuste: number, total: number) => void
  onDevolver: () => void
  onCancelar: (motivo: string) => void
}

export default function CobroPanel({
  pedido, metodosPago, isPending, error, onCobrar, onDevolver, onCancelar,
}: Props) {
  const [metodoPagoId, setMetodoPagoId] = useState<number | null>(null)
  const [showCancel, setShowCancel] = useState(false)
  const [cancelMotivo, setCancelMotivo] = useState('')

  const metodoPago = metodosPago.find(m => m.id === metodoPagoId) ?? null
  const subtotal = pedido.subtotal
  const ajuste = metodoPago ? (subtotal * metodoPago.ajuste_porcentaje) / 100 : 0
  const total = subtotal + ajuste

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={e => { if (e.target === e.currentTarget && !isPending && !showCancel) onDevolver() }}
    >
      <div className="w-full max-w-md overflow-y-auto rounded-2xl bg-zinc-900 max-h-[90vh]">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 p-5">
          <h2 className="text-xl font-bold text-white">
            Pedido #{padOrden(pedido.numero_orden)}
          </h2>
          <button
            onClick={onDevolver}
            disabled={isPending}
            className="text-sm text-zinc-500 transition hover:text-zinc-300 disabled:opacity-40"
          >
            ← volver
          </button>
        </div>

        {/* Ítems */}
        <div className="space-y-3 p-5">
          {pedido.pedido_items.map(item => (
            <div key={item.id} className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-zinc-200">
                  {item.producto?.detalle ?? '—'}
                  {item.variante && (
                    <span className="ml-1 text-zinc-500">· {item.variante.nombre}</span>
                  )}
                </p>
                <p className="text-xs text-zinc-500">
                  {item.cantidad}x · lista {fmt(item.precio_lista)}
                  {item.precio_aplicado !== item.precio_lista && (
                    <span className="ml-1 text-orange-400">→ {fmt(item.precio_aplicado)}</span>
                  )}
                </p>
              </div>
              <span className="shrink-0 text-sm text-zinc-300">
                {fmt(item.cantidad * item.precio_aplicado)}
              </span>
            </div>
          ))}
          {pedido.pedido_descuentos.length > 0 && (
            <div className="space-y-1.5 border-t border-zinc-800 pt-2">
              {pedido.pedido_descuentos.map(d => (
                <div key={d.id} className="flex items-center justify-between gap-4">
                  <p className="flex items-center gap-1.5 text-sm text-violet-400">
                    🏷️ {d.nombre}{d.cantidad > 1 ? ` ×${d.cantidad}` : ''}
                  </p>
                  <span className="shrink-0 text-sm text-violet-400">
                    - {fmt(d.monto_unitario * d.cantidad)}
                  </span>
                </div>
              ))}
            </div>
          )}
          {pedido.notas && (
            <p className="border-t border-zinc-800 pt-2 text-xs text-zinc-500">
              {pedido.notas}
            </p>
          )}
        </div>

        {/* Método de pago */}
        <div className="px-5 pb-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Método de pago</p>
          <div className="flex flex-wrap gap-2">
            {metodosPago.map(m => (
              <button
                key={m.id}
                onClick={() => setMetodoPagoId(m.id)}
                className={`rounded-lg border border-dashed px-3 py-1.5 text-sm font-medium transition ${
                  metodoPagoId === m.id
                    ? 'border-orange-400 bg-orange-400/10 text-orange-400'
                    : 'border-zinc-600 text-zinc-400 hover:border-zinc-400'
                }`}
              >
                {m.nombre}
                {m.ajuste_porcentaje !== 0 && (
                  <span className="ml-1 text-xs opacity-70">
                    {m.ajuste_porcentaje > 0 ? '+' : ''}{m.ajuste_porcentaje}%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Totales */}
        <div className="mx-5 mb-4 overflow-hidden rounded-xl border border-zinc-800">
          <div className="flex justify-between px-4 py-2.5">
            <span className="text-sm text-zinc-500">Subtotal</span>
            <span className="text-sm text-zinc-300">{fmt(subtotal)}</span>
          </div>
          {metodoPago && (
            <div className="flex justify-between border-t border-zinc-800 px-4 py-2.5">
              <span className="text-sm text-zinc-500">
                {metodoPago.ajuste_porcentaje >= 0 ? 'Recargo' : 'Descuento'}
              </span>
              <span className={`text-sm font-medium ${ajuste >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                {ajuste >= 0 ? '+' : ''}{fmt(Math.abs(ajuste))}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-zinc-700 bg-zinc-800 px-4 py-3">
            <span className="font-semibold text-zinc-100">Total</span>
            <span className="text-xl font-bold text-white">
              {fmt(metodoPago ? total : subtotal)}
            </span>
          </div>
        </div>

        {error && <p className="mb-3 px-5 text-sm text-red-400">{error}</p>}

        {/* Acciones */}
        {!showCancel ? (
          <div className="flex gap-3 px-5 pb-5">
            <Button
              onClick={() => metodoPago && onCobrar(metodoPago.id, metodoPago.ajuste_porcentaje, total)}
              disabled={!metodoPagoId || isPending}
              className="flex-1 text-base"
            >
              {isPending ? 'Procesando...' : `Cobrar ${fmt(metodoPago ? total : subtotal)}`}
            </Button>
            <Button variant="secondary" onClick={() => setShowCancel(true)} disabled={isPending}>
              Cancelar
            </Button>
          </div>
        ) : (
          <div className="space-y-3 px-5 pb-5">
            <p className="text-sm font-medium text-red-400">
              ¿Cancelar el pedido #{padOrden(pedido.numero_orden)}?
            </p>
            <input
              type="text"
              placeholder="Motivo (opcional)"
              value={cancelMotivo}
              onChange={e => setCancelMotivo(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
            />
            <div className="flex gap-2">
              <button
                onClick={() => onCancelar(cancelMotivo)}
                disabled={isPending}
                className="flex-1 rounded-lg bg-red-500/80 py-2 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-40"
              >
                {isPending ? 'Cancelando...' : 'Confirmar cancelación'}
              </button>
              <button
                onClick={() => { setShowCancel(false); setCancelMotivo('') }}
                disabled={isPending}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:bg-zinc-800"
              >
                Volver
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
