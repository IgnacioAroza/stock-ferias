'use client'

import { useState } from 'react'
import type { PedidoCobrado } from './types'
import Button from '@/components/Button'

function fmt(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

type Props = {
  pedido: PedidoCobrado
  isPending: boolean
  error: string | null
  onCancelar: (motivo: string) => void
  onClose: () => void
}

export default function CancelCobradoPanel({ pedido, isPending, error, onCancelar, onClose }: Props) {
  const [motivo, setMotivo] = useState('')
  const [confirmado, setConfirmado] = useState(false)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-zinc-900">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 p-5">
          <h2 className="text-lg font-bold text-white">
            Pedido #{String(pedido.numero_orden).padStart(3, '0')}
          </h2>
          <button
            onClick={onClose}
            disabled={isPending}
            className="text-sm text-zinc-500 transition hover:text-zinc-300 disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* Info del cobro */}
        <div className="space-y-2 p-5">
          <div className="flex justify-between text-sm">
            <span className="text-zinc-500">Vendedor</span>
            <span className="text-zinc-200">{pedido.vendedor?.nombre ?? '—'}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-zinc-500">Método de pago</span>
            <span className="text-zinc-200">{pedido.metodo_pago?.nombre ?? '—'}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-zinc-500">Ítems</span>
            <span className="text-zinc-200">{pedido.pedido_items.length}</span>
          </div>
          <div className="flex justify-between border-t border-zinc-800 pt-2">
            <span className="font-semibold text-zinc-100">Total cobrado</span>
            <span className="font-bold text-white">{fmt(pedido.total_cobrado ?? pedido.subtotal)}</span>
          </div>
        </div>

        {/* Confirmación */}
        <div className="px-5 pb-5 space-y-3">
          {!confirmado ? (
            <Button variant="danger" onClick={() => setConfirmado(true)} className="w-full">
              Cancelar este cobro
            </Button>
          ) : (
            <>
              <p className="text-sm font-medium text-red-400">
                ¿Confirmar cancelación? El stock se revertirá automáticamente.
              </p>
              <input
                type="text"
                placeholder="Motivo (opcional)"
                value={motivo}
                onChange={e => setMotivo(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
              />
              {error && <p className="text-xs text-red-400">{error}</p>}
              <div className="flex gap-2">
                <Button variant="danger" onClick={() => onCancelar(motivo)} disabled={isPending} className="flex-1">
                  {isPending ? 'Cancelando...' : 'Confirmar'}
                </Button>
                <Button variant="secondary" onClick={() => setConfirmado(false)} disabled={isPending}>
                  Volver
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
