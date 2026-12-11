'use client'

function timeAgo(iso: string, now: number): string {
  const diff = now - new Date(iso).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return '<1m'
  if (min < 60) return `${min}m`
  return `${Math.floor(min / 60)}h`
}

type Props = {
  numeroOrden: number
  subtotal: number
  totalCobrado?: number | null
  vendedorNombre: string | null
  itemCount: number
  timestampAt: string
  metodoPagoNombre?: string | null
  variant: 'pendiente' | 'enCobro' | 'cobrado'
  now: number
  onClick?: () => void
}

export default function PedidoCard({
  numeroOrden, subtotal, totalCobrado, vendedorNombre,
  itemCount, timestampAt, metodoPagoNombre, variant, now, onClick,
}: Props) {
  const initial = (vendedorNombre?.[0] ?? '?').toUpperCase()
  const precio = totalCobrado ?? subtotal

  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`w-full rounded-xl p-4 text-left transition ${
        variant === 'enCobro'
          ? 'border-2 border-dashed border-orange-400 bg-zinc-800'
          : variant === 'cobrado'
          ? onClick ? 'bg-zinc-800/50 hover:bg-zinc-800 cursor-pointer' : 'bg-zinc-800/50 cursor-default'
          : 'bg-zinc-800 hover:bg-zinc-700'
      }`}
    >
      <div className="mb-2 flex items-start justify-between">
        <span className="font-mono text-4xl font-bold leading-none text-white">
          {String(numeroOrden).padStart(3, '0')}
        </span>
        <span className="mt-1 text-xs text-zinc-500">{timeAgo(timestampAt, now)}</span>
      </div>

      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-orange-400 bg-zinc-700 text-xs font-bold text-orange-400">
          {initial}
        </div>
        <span className="text-sm text-zinc-300">{vendedorNombre ?? 'Vendedor'}</span>
        <span className="text-zinc-600">·</span>
        <span className="text-sm text-zinc-400">{itemCount}</span>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xl font-bold text-orange-400">
          ${precio.toLocaleString('es-AR')}
        </span>
        {metodoPagoNombre && (
          <span className="rounded-full border border-dashed border-zinc-600 px-2 py-0.5 text-xs uppercase tracking-wide text-zinc-400">
            {metodoPagoNombre}
          </span>
        )}
      </div>
    </button>
  )
}
