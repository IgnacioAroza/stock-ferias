'use client'

import { useState } from 'react'
import { fmtPrice } from './ProductCard'
import { fmtValor } from './DescuentoCard'
import type { CartItem, Descuento, DescuentoCartItem } from './types'

const QTY_BTN = 'flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-700 text-lg text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-30'

// ─── CartItemRow ──────────────────────────────────────────────────────────────

function CartItemRow({
  item,
  onUpdateCantidad,
  onUpdatePrecio,
  onRemove,
}: {
  item: CartItem
  onUpdateCantidad: (n: number) => void
  onUpdatePrecio: (n: number) => void
  onRemove: () => void
}) {
  const [editingPrice, setEditingPrice] = useState(false)
  const [priceInput, setPriceInput] = useState(item.precio_aplicado.toString())

  const handlePriceBlur = () => {
    const val = parseFloat(priceInput)
    if (!isNaN(val) && val >= 0) onUpdatePrecio(val)
    else setPriceInput(item.precio_aplicado.toString())
    setEditingPrice(false)
  }

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="inline-block rounded-md border border-orange-400/40 bg-orange-400/10 px-1.5 py-0.5 font-mono text-xs font-bold tracking-wide text-orange-300">
            {item.codigo}
          </span>
          <p className="mt-1 text-sm font-semibold leading-tight text-zinc-100">{item.detalle}</p>
        </div>
        <button
          onClick={onRemove}
          className="shrink-0 rounded-lg p-1 text-zinc-500 transition hover:bg-red-950 hover:text-red-400"
        >
          ✕
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        {/* Cantidad */}
        <div className="flex items-center gap-2">
          <button onClick={() => onUpdateCantidad(Math.max(1, item.cantidad - 1))} className={QTY_BTN}>−</button>
          <span className="w-6 text-center text-sm font-bold text-zinc-100">{item.cantidad}</span>
          <button
            onClick={() => onUpdateCantidad(item.cantidad + 1)}
            disabled={item.stock !== null && item.cantidad >= item.stock}
            className={QTY_BTN}
          >+</button>
        </div>
        {/* Precio */}
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-sm font-bold text-zinc-100">{fmtPrice(item.precio_aplicado * item.cantidad)}</span>
          <div className="flex items-center gap-1">
            {editingPrice ? (
              <input
                type="number"
                value={priceInput}
                onChange={e => setPriceInput(e.target.value)}
                onBlur={handlePriceBlur}
                onKeyDown={e => e.key === 'Enter' && handlePriceBlur()}
                autoFocus
                className="w-24 rounded border border-zinc-600 bg-zinc-800 px-2 py-0.5 text-right text-xs text-zinc-100"
              />
            ) : (
              <button
                onClick={() => { setPriceInput(item.precio_aplicado.toString()); setEditingPrice(true) }}
                className="text-xs text-zinc-500 underline-offset-2 hover:underline"
              >
                {fmtPrice(item.precio_aplicado)} c/u
              </button>
            )}
            {item.precio_aplicado !== item.precio_lista && (
              <span className="text-xs text-zinc-700 line-through">{fmtPrice(item.precio_lista)}</span>
            )}
            {!item.precio_manual && item.precio_aplicado !== item.precio_lista && (
              <span className="rounded-full bg-orange-400/10 px-1.5 py-0.5 text-[10px] font-semibold text-orange-400">PROMO</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── ComboCartGroup ─────────────────────────────────────────────────────────────
// Los ítems de un combo se editan/eliminan como unidad: cambiar la cantidad escala
// todos sus componentes juntos, y no se puede editar el precio de un componente
// suelto (rompería el prorrateo del combo).

function ComboCartGroup({
  nombre,
  items,
  onUpdateCantidad,
  onRemove,
}: {
  nombre: string
  items: CartItem[]
  onUpdateCantidad: (unidades: number) => void
  onRemove: () => void
}) {
  const unidades = items[0].cantidad / (items[0].combo_cantidad_unitaria ?? 1)
  const total = items.reduce((sum, i) => sum + i.precio_aplicado * i.cantidad, 0)
  const sinStock = items.some(i =>
    i.stock !== null && i.cantidad + (i.combo_cantidad_unitaria ?? 1) > i.stock
  )

  return (
    <div className="rounded-2xl border border-orange-400/30 bg-orange-400/5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="inline-block rounded-md border border-orange-400/40 bg-orange-400/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
            combo
          </span>
          <p className="mt-1 text-sm font-semibold leading-tight text-zinc-100">{nombre}</p>
        </div>
        <button
          onClick={onRemove}
          className="shrink-0 rounded-lg p-1 text-zinc-500 transition hover:bg-red-950 hover:text-red-400"
        >
          ✕
        </button>
      </div>

      <div className="mt-2 flex flex-col gap-0.5">
        {items.map(i => (
          <p key={i.key} className="text-xs text-zinc-500">
            {i.combo_cantidad_unitaria}× {i.detalle}
          </p>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => onUpdateCantidad(Math.max(1, unidades - 1))} className={QTY_BTN}>−</button>
          <span className="w-6 text-center text-sm font-bold text-zinc-100">{unidades}</span>
          <button onClick={() => onUpdateCantidad(unidades + 1)} disabled={sinStock} className={QTY_BTN}>+</button>
        </div>
        <span className="text-sm font-bold text-zinc-100">{fmtPrice(total)}</span>
      </div>
    </div>
  )
}

// ─── Descuentos y promociones ──────────────────────────────────────────────────

function DescuentoCartRow({
  item,
  onUpdateCantidad,
  onRemove,
}: {
  item: DescuentoCartItem
  onUpdateCantidad: (n: number) => void
  onRemove: () => void
}) {
  return (
    <div className="rounded-2xl border border-violet-400/30 bg-zinc-900 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span className="mt-0.5 shrink-0">🏷️</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-zinc-100">{item.nombre}</p>
            <p className="text-xs text-zinc-500">Descuento</p>
          </div>
        </div>
        <button
          onClick={onRemove}
          className="shrink-0 rounded-lg p-1 text-zinc-500 transition hover:bg-red-950 hover:text-red-400"
        >
          ✕
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => onUpdateCantidad(Math.max(1, item.cantidad - 1))} className={QTY_BTN}>−</button>
          <span className="w-6 text-center text-sm font-bold text-zinc-100">{item.cantidad}</span>
          <button onClick={() => onUpdateCantidad(item.cantidad + 1)} className={QTY_BTN}>+</button>
        </div>
        <span className="text-sm font-bold text-violet-400">
          − {fmtPrice(item.monto_unitario * item.cantidad)}
        </span>
      </div>
    </div>
  )
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}
      strokeLinecap="round" strokeLinejoin="round"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function DescuentosSection({
  descuentosCarrito,
  descuentosDisponibles,
  onAddDescuento,
  onUpdateDescuentoCantidad,
  onRemoveDescuento,
}: {
  descuentosCarrito: DescuentoCartItem[]
  descuentosDisponibles: Descuento[]
  onAddDescuento: (d: Descuento) => void
  onUpdateDescuentoCantidad: (descuentoId: number, cantidad: number) => void
  onRemoveDescuento: (descuentoId: number) => void
}) {
  const [pickerOpen, setPickerOpen] = useState(false)

  return (
    <div className="mt-3 flex flex-col gap-3">
      {descuentosCarrito.map(d => (
        <DescuentoCartRow
          key={d.descuento_id}
          item={d}
          onUpdateCantidad={n => onUpdateDescuentoCantidad(d.descuento_id, n)}
          onRemove={() => onRemoveDescuento(d.descuento_id)}
        />
      ))}

      {descuentosDisponibles.length > 0 && (
        <div>
          <button
            onClick={() => setPickerOpen(v => !v)}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-violet-400/40 bg-zinc-900 px-4 py-3 text-left outline-none transition hover:border-violet-400/60"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-zinc-100">
              🏷️ Agregar descuento / promoción
            </span>
            <ChevronIcon open={pickerOpen} />
          </button>

          {pickerOpen && (
            <div className="mt-1 flex flex-col divide-y divide-zinc-800 overflow-hidden rounded-xl border border-violet-400/40 bg-zinc-900">
              {descuentosDisponibles.map(d => (
                <div key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0">🏷️</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-zinc-100">{d.nombre}</p>
                      <p className="text-xs text-zinc-500">Descuento · {fmtValor(d)}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => onAddDescuento(d)}
                    className="shrink-0 rounded-full border border-violet-400/50 px-3 py-1 text-xs font-medium text-violet-400 transition hover:bg-violet-400/10"
                  >
                    Agregar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── CartView ─────────────────────────────────────────────────────────────────

type Props = {
  cart: CartItem[]
  descuentosCarrito: DescuentoCartItem[]
  descuentosDisponibles: Descuento[]
  notas: string
  totalItems: number
  subtotalProductos: number
  subtotal: number
  isPending: boolean
  submitError: string | null
  onUpdateCantidad: (key: string, val: number) => void
  onUpdatePrecio: (key: string, val: number) => void
  onRemove: (key: string) => void
  onUpdateComboCantidad: (comboId: number, unidades: number) => void
  onRemoveCombo: (comboId: number) => void
  onAddDescuento: (d: Descuento) => void
  onUpdateDescuentoCantidad: (descuentoId: number, cantidad: number) => void
  onRemoveDescuento: (descuentoId: number) => void
  onNotasChange: (val: string) => void
  onClose: () => void
  onCancel: () => void
  onSubmit: () => void
}

export default function CartView({
  cart, descuentosCarrito, descuentosDisponibles, notas, totalItems, subtotalProductos, subtotal,
  isPending, submitError,
  onUpdateCantidad, onUpdatePrecio, onRemove, onUpdateComboCantidad, onRemoveCombo,
  onAddDescuento, onUpdateDescuentoCantidad, onRemoveDescuento, onNotasChange,
  onClose, onCancel, onSubmit,
}: Props) {
  const sueltos = cart.filter(i => i.combo_id === null)
  const combosEnCarrito = new Map<number, CartItem[]>()
  for (const item of cart) {
    if (item.combo_id === null) continue
    const arr = combosEnCarrito.get(item.combo_id) ?? []
    arr.push(item)
    combosEnCarrito.set(item.combo_id, arr)
  }
  const subtotalDescuentos = descuentosCarrito.reduce((sum, d) => sum + d.monto_unitario * d.cantidad, 0)

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-900 px-4 py-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-100">Pedido</h2>
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm text-zinc-400 hover:bg-zinc-800"
          >
            ← Seguir cargando
          </button>
        </div>
      </div>

      {/* Items */}
      <div className="flex-1 px-4 py-4">
        {cart.length === 0 ? (
          <p className="py-12 text-center text-sm text-zinc-600">El pedido está vacío.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {[...combosEnCarrito.entries()].map(([comboId, items]) => (
              <ComboCartGroup
                key={`combo-${comboId}`}
                nombre={items[0].combo_nombre ?? 'Combo'}
                items={items}
                onUpdateCantidad={unidades => onUpdateComboCantidad(comboId, unidades)}
                onRemove={() => onRemoveCombo(comboId)}
              />
            ))}
            {sueltos.map(item => (
              <CartItemRow
                key={item.key}
                item={item}
                onUpdateCantidad={val => onUpdateCantidad(item.key, val)}
                onUpdatePrecio={val => onUpdatePrecio(item.key, val)}
                onRemove={() => onRemove(item.key)}
              />
            ))}
          </div>
        )}

        {/* Descuentos y promociones */}
        <DescuentosSection
          descuentosCarrito={descuentosCarrito}
          descuentosDisponibles={descuentosDisponibles}
          onAddDescuento={onAddDescuento}
          onUpdateDescuentoCantidad={onUpdateDescuentoCantidad}
          onRemoveDescuento={onRemoveDescuento}
        />

        {/* Notas */}
        <div className="mt-6">
          <label className="mb-1.5 block text-sm font-medium text-zinc-300">
            Notas <span className="font-normal text-zinc-600">(opcional)</span>
          </label>
          <textarea
            value={notas}
            onChange={e => onNotasChange(e.target.value)}
            placeholder="Combos, aclaraciones, pedidos especiales…"
            rows={3}
            className="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-zinc-500"
          />
        </div>
      </div>

      {/* Footer */}
      <div className="sticky bottom-0 border-t border-zinc-800 bg-zinc-900 px-4 pb-8 pt-4">
        {submitError && (
          <p className="mb-3 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-400">{submitError}</p>
        )}
        {subtotalDescuentos > 0 && (
          <div className="mb-2 flex flex-col gap-1 text-xs">
            <div className="flex justify-between text-zinc-500">
              <span>Productos</span>
              <span>{fmtPrice(subtotalProductos)}</span>
            </div>
            <div className="flex justify-between text-violet-400">
              <span>Descuentos</span>
              <span>- {fmtPrice(subtotalDescuentos)}</span>
            </div>
          </div>
        )}
        <div className="mb-4 flex items-baseline justify-between">
          <span className="text-sm text-zinc-500">{totalItems} {totalItems === 1 ? 'ítem' : 'ítems'}</span>
          <span className="text-2xl font-bold text-zinc-100">{fmtPrice(subtotal)}</span>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-xl border border-zinc-700 py-3.5 text-sm font-medium text-zinc-400 transition hover:bg-zinc-800"
          >
            Cancelar pedido
          </button>
          <button
            onClick={onSubmit}
            disabled={isPending || cart.length === 0}
            className="flex-2 rounded-xl bg-orange-400 py-3.5 text-sm font-semibold text-black transition hover:bg-orange-500 disabled:opacity-50"
          >
            {isPending ? 'Enviando…' : 'Enviar pedido'}
          </button>
        </div>
      </div>
    </div>
  )
}
