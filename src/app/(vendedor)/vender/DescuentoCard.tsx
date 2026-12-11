'use client'

import type { Descuento } from './types'

export function fmtValor(d: Pick<Descuento, 'tipo' | 'valor'>) {
  return d.tipo === 'porcentaje'
    ? `-${d.valor}%`
    : `-$${d.valor.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function DescuentoCard({
  descuento,
  onTap,
}: {
  descuento: Descuento
  onTap: (d: Descuento) => void
}) {
  return (
    <button
      onClick={() => onTap(descuento)}
      className="flex w-full items-center gap-3 rounded-2xl border border-violet-400/30 bg-violet-400/5 p-3 text-left transition active:scale-[0.98]"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-400/10 text-lg">
        🏷️
      </div>
      <div className="min-w-0 flex-1">
        <span className="inline-block rounded-md border border-violet-400/40 bg-violet-400/10 px-1.5 py-0.5 font-mono text-xs font-bold tracking-wide text-violet-300">
          {descuento.codigo}
        </span>
        <p className="mt-1 line-clamp-1 text-sm font-semibold leading-tight text-zinc-100">{descuento.nombre}</p>
      </div>
      <span className="shrink-0 text-sm font-bold text-violet-400">{fmtValor(descuento)}</span>
    </button>
  )
}
