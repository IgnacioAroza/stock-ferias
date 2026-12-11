'use client'

import { fmtPrice } from './ProductCard'
import type { Combo } from './types'

function stockDisponible(item: Combo['combo_items'][number]) {
  return item.variante?.stock ?? item.producto.stock ?? 0
}

export default function ComboCard({
  combo,
  onTap,
}: {
  combo: Combo
  onTap: (c: Combo) => void
}) {
  const sinStock = combo.combo_items.some(i => stockDisponible(i) < i.cantidad)
  const primeraFoto = combo.foto_url ?? combo.combo_items.find(i => i.variante?.foto_url ?? i.producto.foto_url)?.producto.foto_url ?? null
  const incluye = combo.combo_items
    .map(i => `${i.cantidad > 1 ? `${i.cantidad}× ` : ''}${i.producto.detalle}${i.variante ? ` (${i.variante.nombre})` : ''}`)
    .join(' + ')

  return (
    <button
      onClick={() => !sinStock && onTap(combo)}
      disabled={sinStock}
      className={`flex w-full items-center gap-3 rounded-2xl border border-orange-400/30 bg-orange-400/5 p-3 text-left transition active:scale-[0.98] ${
        sinStock ? 'opacity-40' : ''
      }`}
    >
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-800">
        {primeraFoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={primeraFoto} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="text-2xl">🎁</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <span className="inline-block rounded-md border border-orange-400/40 bg-orange-400/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
          combo
        </span>
        <p className="mt-1 line-clamp-2 text-sm font-semibold leading-tight text-zinc-100">{combo.nombre}</p>
        <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{incluye}</p>
        {sinStock && <p className="mt-1 text-xs text-red-400">sin stock de algún componente</p>}
        <p className="mt-1 text-sm font-bold text-orange-400">{fmtPrice(combo.precio)}</p>
      </div>

      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl font-light ${
        sinStock ? 'bg-zinc-800 text-zinc-600' : 'bg-orange-400 text-zinc-900'
      }`}>
        +
      </div>
    </button>
  )
}
