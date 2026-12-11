'use client'

import { fmtPrice } from './ProductCard'

export default function CartPill({
  totalItems,
  subtotal,
  onClick,
}: {
  totalItems: number
  subtotal: number
  onClick: () => void
}) {
  if (totalItems === 0) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 px-4 pb-6 pt-2">
      <button
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-2xl bg-orange-400 px-4 py-3.5 transition active:scale-95"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white">
          {totalItems > 9 ? '9+' : totalItems}
        </span>
        <span className="flex-1 text-left text-sm font-semibold text-white">ver pedido</span>
        <span className="text-sm text-white/80">
          {totalItems} {totalItems === 1 ? 'ítem' : 'ítems'} · {fmtPrice(subtotal)}
        </span>
      </button>
    </div>
  )
}
