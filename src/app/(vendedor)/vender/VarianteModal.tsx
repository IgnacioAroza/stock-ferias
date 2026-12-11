'use client'

import { fmtPrice } from './ProductCard'
import { precioConPromo } from '@/lib/promo'
import type { Producto, Variante } from './types'

function promoHint(variante: Variante): string | null {
  if (!variante.promo_activo || variante.promo_cantidad_minima === null) return null
  const precioPromo = precioConPromo(variante.precio_venta, variante, variante.promo_cantidad_minima)
  return `🏷️ ${variante.promo_cantidad_minima}+ · ${fmtPrice(precioPromo)} c/u`
}

function productoPromoHint(producto: Producto): string | null {
  if (!producto.promo_activo || producto.promo_cantidad_minima === null) return null
  const detalle = producto.promo_tipo === 'precio_fijo'
    ? `${fmtPrice(producto.promo_valor!)} c/u`
    : `-${producto.promo_valor}%`
  return `🏷️ ${producto.promo_cantidad_minima}+ combinando variantes · ${detalle}`
}

const QTY_BTN =
  'flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 text-xl text-zinc-300 transition active:scale-95 hover:bg-zinc-800 disabled:opacity-30'

type Props = {
  producto: Producto
  variante: Variante | null
  cantidad: number
  categoriaNombre: string | null
  onSelectVariante: (v: Variante) => void
  onChangeCantidad: (n: number) => void
  onAdd: () => void
  onClose: () => void
}

export default function VarianteModal({
  producto, variante, cantidad, categoriaNombre,
  onSelectVariante, onChangeCantidad, onAdd, onClose,
}: Props) {
  const variantesActivas = producto.producto_variantes.filter(v => v.activo)
  const headerFoto = variante?.foto_url ?? producto.foto_url

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-black/60"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-zinc-900 px-4 pb-10 pt-4">
        {/* Drag handle */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-700" />

        {/* Product header */}
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-800">
            {headerFoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={headerFoto} alt="" className="h-full w-full object-cover" />
            ) : (
              <svg className="h-6 w-6 text-zinc-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-md border border-orange-400/40 bg-orange-400/10 px-1.5 py-0.5 font-mono text-sm font-bold tracking-wide text-orange-300">
              {producto.codigo}
            </span>
            <p className="mt-1 font-semibold leading-tight text-zinc-100">{producto.detalle}</p>
            {categoriaNombre && (
              <p className="mt-0.5 text-xs text-zinc-500">categoría: {categoriaNombre}</p>
            )}
            {productoPromoHint(producto) && (
              <p className="mt-0.5 text-xs text-orange-400">{productoPromoHint(producto)}</p>
            )}
            <span className="mt-1.5 inline-block rounded-full bg-orange-400 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-zinc-900">
              {variantesActivas.length} VARIANTES
            </span>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-300"
          >
            ✕
          </button>
        </div>

        {/* Selected trigger */}
        <p className="mb-2 text-sm text-zinc-400">Elegí variante</p>
        <div className="mb-3 rounded-xl bg-zinc-800 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            {variante ? (
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-zinc-100">{variante.nombre}</p>
                <p className="mt-0.5 font-mono text-xs text-zinc-500">
                  stock {variante.stock} · {fmtPrice(variante.precio_venta)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-zinc-500">Seleccioná una variante</p>
            )}
            <svg className="h-3 w-3 shrink-0 text-orange-400" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 1l5 5 5-5" />
            </svg>
          </div>
        </div>

        {/* Variant list */}
        <div className="mb-5 divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800">
          {variantesActivas.map(v => {
            const sinStock = v.stock === 0
            const seleccionada = variante?.id === v.id
            const fotoDisplay = v.foto_url ?? producto.foto_url
            return (
              <button
                key={v.id}
                onClick={() => !sinStock && onSelectVariante(v)}
                disabled={sinStock}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
                  seleccionada
                    ? 'bg-zinc-800'
                    : sinStock
                    ? 'cursor-not-allowed bg-zinc-900'
                    : 'bg-zinc-900 active:scale-[0.99] hover:bg-zinc-800'
                }`}
              >
                {/* Indicator / foto */}
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded ${
                    seleccionada ? 'bg-orange-400' : 'bg-zinc-700'
                  }`}
                >
                  {!seleccionada && fotoDisplay ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fotoDisplay} alt="" className="h-full w-full object-cover" />
                  ) : !seleccionada ? (
                    <svg className="h-3 w-3 text-zinc-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                  ) : null}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-medium leading-tight ${
                      sinStock ? 'text-zinc-600' : seleccionada ? 'text-zinc-100' : 'text-zinc-200'
                    }`}
                  >
                    {v.nombre}
                  </p>
                  <p className={`mt-0.5 font-mono text-xs ${sinStock ? 'text-zinc-700' : 'text-zinc-500'}`}>
                    stock {v.stock}{sinStock ? ' · agotado' : ''}
                  </p>
                  {!sinStock && promoHint(v) && (
                    <p className="mt-0.5 text-[11px] text-zinc-500">{promoHint(v)}</p>
                  )}
                </div>

                {/* Price */}
                <p className={`text-sm font-bold ${sinStock ? 'text-zinc-700' : 'text-orange-400'}`}>
                  {fmtPrice(v.precio_venta)}
                </p>
              </button>
            )
          })}
        </div>

        {/* Cantidad */}
        <div className="mb-5 flex items-center gap-4">
          <span className="text-sm text-zinc-400">cantidad</span>
          <button
            onClick={() => onChangeCantidad(Math.max(1, cantidad - 1))}
            className={QTY_BTN}
          >
            −
          </button>
          <span className="w-8 text-center text-xl font-bold text-zinc-100">{cantidad}</span>
          <button
            onClick={() => onChangeCantidad(Math.min(cantidad + 1, variante?.stock ?? 999))}
            disabled={variante !== null && cantidad >= (variante?.stock ?? 0)}
            className={QTY_BTN}
          >
            +
          </button>
        </div>

        {/* Add button */}
        <button
          onClick={onAdd}
          disabled={!variante}
          className="w-full rounded-2xl bg-orange-400 py-4 text-sm font-bold text-black transition active:scale-[0.98] disabled:opacity-30 hover:bg-orange-300"
        >
          {variante
            ? `Agregar al pedido · ${fmtPrice(precioConPromo(variante.precio_venta, variante, cantidad) * cantidad)}`
            : 'Seleccioná una variante'}
        </button>
      </div>
    </div>
  )
}
