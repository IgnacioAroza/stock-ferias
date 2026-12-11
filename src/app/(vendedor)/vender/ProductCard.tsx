'use client'

import { precioConPromo } from '@/lib/promo'
import type { Producto } from './types'

export function fmtPrice(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function promoHint(precioLista: number, promo: Producto): string | null {
  if (!promo.promo_activo || promo.promo_cantidad_minima === null) return null
  const precioPromo = precioConPromo(precioLista, promo, promo.promo_cantidad_minima)
  return `🏷️ ${promo.promo_cantidad_minima}+ · ${fmtPrice(precioPromo)} c/u`
}

function tienePromoConVariantes(producto: Producto): boolean {
  if (producto.promo_activo && producto.promo_cantidad_minima !== null) return true
  return producto.producto_variantes.some(v => v.activo && v.promo_activo && v.promo_cantidad_minima !== null)
}

export default function ProductCard({
  producto,
  onTap,
}: {
  producto: Producto
  onTap: (p: Producto) => void
}) {
  const variantesActivas = producto.producto_variantes.filter(v => v.activo)
  const precioBase = producto.tiene_variantes
    ? variantesActivas.length > 0
      ? Math.min(...variantesActivas.map(v => v.precio_venta))
      : null
    : producto.precio_venta
  const stockTotal = producto.tiene_variantes
    ? variantesActivas.reduce((sum, v) => sum + v.stock, 0)
    : (producto.stock ?? 0)
  const sinStock = stockTotal === 0
  const deshabilitado = (producto.tiene_variantes && variantesActivas.length === 0) || sinStock

  return (
    <button
      onClick={() => !deshabilitado && onTap(producto)}
      disabled={deshabilitado}
      className={`flex w-full items-center gap-3 rounded-2xl bg-zinc-900 p-3 text-left transition active:scale-[0.98] ${
        deshabilitado ? 'opacity-40' : ''
      }`}
    >
      {/* Foto */}
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-800">
        {producto.foto_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={producto.foto_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <svg className="h-6 w-6 text-zinc-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <span className={`inline-block rounded-md border px-1.5 py-0.5 font-mono text-sm font-bold tracking-wide ${
          sinStock ? 'border-zinc-700 text-zinc-500' : 'border-orange-400/40 bg-orange-400/10 text-orange-300'
        }`}>
          {producto.codigo}
        </span>
        <p className={`mt-1 line-clamp-2 text-sm font-semibold leading-tight ${sinStock ? 'text-zinc-500' : 'text-zinc-100'}`}>
          {producto.detalle}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {producto.tiene_variantes && variantesActivas.length > 0 && (
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
              {variantesActivas.length} VAR.
            </span>
          )}
          {producto.tiene_variantes && tienePromoConVariantes(producto) && (
            <span className="rounded-full bg-orange-400/10 px-2 py-0.5 text-xs font-medium text-orange-400">
              🏷️ promo
            </span>
          )}
          <span className={`text-xs ${sinStock ? 'text-red-400' : 'text-zinc-500'}`}>
            stock {stockTotal}
          </span>
        </div>
        {precioBase !== null && (
          <p className="mt-1 text-sm font-bold text-orange-400">
            {producto.tiene_variantes ? 'desde ' : ''}{fmtPrice(precioBase)}
          </p>
        )}
        {!producto.tiene_variantes && precioBase !== null && promoHint(precioBase, producto) && (
          <p className="mt-0.5 text-[11px] text-zinc-500">{promoHint(precioBase, producto)}</p>
        )}
      </div>

      {/* Botón + */}
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl font-light ${
        deshabilitado ? 'bg-zinc-800 text-zinc-600' : 'bg-orange-400 text-zinc-900'
      }`}>
        +
      </div>
    </button>
  )
}
