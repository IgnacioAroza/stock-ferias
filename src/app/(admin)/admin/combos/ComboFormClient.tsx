'use client'

import { useState, useMemo, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createCombo, updateCombo } from './actions'
import type { Combo, ProductoSimple } from './types'
import Button from '@/components/Button'

const INPUT =
  'rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 w-full dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:ring-zinc-700'

const LABEL = 'mb-1 block text-xs text-zinc-500 dark:text-zinc-400'

function formatPrice(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

type ItemLocal = {
  producto_id: number
  variante_id: number | null
  cantidad: number
  precio_venta: number // snapshot solo para mostrar el "valor sin combo" de referencia
  nombre: string // "Cuaderno A4 — Tapa Dura"
}

export default function ComboFormClient({
  combo,
  productos,
}: {
  combo: Combo | null
  productos: ProductoSimple[]
}) {
  const router = useRouter()
  const isEdit = combo !== null

  const [nombre, setNombre] = useState(combo?.nombre ?? '')
  const [precio, setPrecio] = useState(combo?.precio?.toString() ?? '')
  const [activo, setActivo] = useState(combo?.activo ?? true)
  const [items, setItems] = useState<ItemLocal[]>(() => {
    if (!combo) return []
    return combo.combo_items.map(i => {
      const prod = productos.find(p => p.id === i.producto_id)
      const varLocal = prod?.producto_variantes.find(v => v.id === i.variante_id)
      const precioVenta = varLocal?.precio_venta ?? prod?.precio_venta ?? 0
      const nombreProd = i.producto?.detalle ?? prod?.detalle ?? '(producto eliminado)'
      const nombreVar = i.variante?.nombre ?? varLocal?.nombre
      return {
        producto_id: i.producto_id,
        variante_id: i.variante_id,
        cantidad: i.cantidad,
        precio_venta: precioVenta,
        nombre: nombreVar ? `${nombreProd} — ${nombreVar}` : nombreProd,
      }
    })
  })

  const [search, setSearch] = useState('')
  const [expandido, setExpandido] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const valorSinCombo = useMemo(
    () => items.reduce((sum, i) => sum + i.precio_venta * i.cantidad, 0),
    [items]
  )

  const resultados = useMemo(() => {
    if (search.trim().length < 1) return []
    const q = search.toLowerCase()
    return productos
      .filter(p => p.activo && (p.detalle.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q)))
      .slice(0, 8)
  }, [search, productos])

  const yaAgregado = (producto_id: number, variante_id: number | null) =>
    items.some(i => i.producto_id === producto_id && i.variante_id === variante_id)

  const agregarItem = (producto: ProductoSimple, variante: ProductoSimple['producto_variantes'][number] | null) => {
    if (yaAgregado(producto.id, variante?.id ?? null)) return
    setItems(prev => [...prev, {
      producto_id: producto.id,
      variante_id: variante?.id ?? null,
      cantidad: 1,
      precio_venta: variante?.precio_venta ?? producto.precio_venta ?? 0,
      nombre: variante ? `${producto.detalle} — ${variante.nombre}` : producto.detalle,
    }])
    setSearch('')
    setExpandido(null)
  }

  const quitarItem = (producto_id: number, variante_id: number | null) =>
    setItems(prev => prev.filter(i => !(i.producto_id === producto_id && i.variante_id === variante_id)))

  const actualizarCantidad = (producto_id: number, variante_id: number | null, cantidad: number) =>
    setItems(prev => prev.map(i =>
      i.producto_id === producto_id && i.variante_id === variante_id ? { ...i, cantidad } : i
    ))

  const handleGuardar = () => {
    setError(null)
    if (!nombre.trim()) { setError('El nombre es requerido.'); return }
    const precioNum = parseFloat(precio)
    if (precio === '' || isNaN(precioNum) || precioNum < 0) { setError('El precio es requerido.'); return }
    if (items.length < 2) { setError('Agregá al menos 2 productos al combo.'); return }

    startTransition(async () => {
      try {
        const data = {
          nombre,
          precio: precioNum,
          activo,
          items: items.map(i => ({ producto_id: i.producto_id, variante_id: i.variante_id, cantidad: i.cantidad })),
        }
        if (isEdit) {
          await updateCombo(combo.id, data)
        } else {
          await createCombo(data)
        }
        router.push('/admin/combos')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al guardar.')
      }
    })
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
            Combo · {isEdit ? 'editar' : 'nuevo'}
          </h1>
          {isEdit && (
            <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">{combo.nombre}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/combos"
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            descartar
          </Link>
          <Button onClick={handleGuardar} disabled={isPending}>
            {isPending ? 'Guardando...' : 'guardar cambios'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Info básica */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
        <div className="flex flex-col gap-4">
          <div>
            <label className={LABEL}>nombre del combo</label>
            <input
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              required maxLength={80} placeholder="ej: Vuelta al cole"
              className={INPUT}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>precio del combo</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">$</span>
                <input type="number" value={precio} onChange={e => setPrecio(e.target.value)} min={0} step="0.01" placeholder="0,00" className={INPUT + ' pl-7'} />
              </div>
              {items.length > 0 && (
                <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                  valor sin combo: {formatPrice(valorSinCombo)}
                  {precio !== '' && !isNaN(parseFloat(precio)) && parseFloat(precio) < valorSinCombo && (
                    <span className="text-emerald-500"> · ahorro {formatPrice(valorSinCombo - parseFloat(precio))}</span>
                  )}
                </p>
              )}
            </div>
            <div className="flex items-end pb-2.5">
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input type="checkbox" checked={activo} onChange={e => setActivo(e.target.checked)} className="h-4 w-4 accent-orange-400" />
                combo activo
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Productos del combo */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
        <p className="mb-1 text-sm font-semibold text-zinc-900 dark:text-zinc-50">Productos del combo</p>
        <p className="mb-4 text-xs text-zinc-400 dark:text-zinc-500">agregá al menos 2 productos existentes</p>

        {/* Buscador */}
        <div className="relative">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="buscar producto por nombre o código..."
            className={INPUT}
          />
          {resultados.length > 0 && (
            <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
              {resultados.map(p => (
                <div key={p.id}>
                  {p.tiene_variantes ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setExpandido(v => v === p.id ? null : p.id)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
                      >
                        <span className="text-zinc-900 dark:text-zinc-100">{p.detalle}</span>
                        <span className="text-xs text-zinc-400">{p.producto_variantes.filter(v => v.activo).length} variantes ›</span>
                      </button>
                      {expandido === p.id && (
                        <div className="border-t border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/50">
                          {p.producto_variantes.filter(v => v.activo).map(v => (
                            <button
                              key={v.id}
                              type="button"
                              disabled={yaAgregado(p.id, v.id)}
                              onClick={() => agregarItem(p, v)}
                              className="flex w-full items-center justify-between py-1.5 pl-6 pr-3 text-left text-xs text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800"
                            >
                              <span>↳ {v.nombre}</span>
                              <span>{yaAgregado(p.id, v.id) ? 'ya agregado' : formatPrice(v.precio_venta)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={yaAgregado(p.id, null)}
                      onClick={() => agregarItem(p, null)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-zinc-50 disabled:opacity-40 dark:hover:bg-zinc-800"
                    >
                      <span className="text-zinc-900 dark:text-zinc-100">{p.detalle}</span>
                      <span className="text-xs text-zinc-400">{yaAgregado(p.id, null) ? 'ya agregado' : formatPrice(p.precio_venta ?? 0)}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Ítems agregados */}
        {items.length === 0 ? (
          <p className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">Todavía no agregaste productos.</p>
        ) : (
          <div className="mt-4 flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.map(i => (
              <div key={`${i.producto_id}-${i.variante_id ?? 'base'}`} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm text-zinc-800 dark:text-zinc-200">{i.nombre}</span>
                <input
                  type="number" min={1} step="1" value={i.cantidad}
                  onChange={e => actualizarCantidad(i.producto_id, i.variante_id, Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 rounded border border-zinc-200 bg-white px-2 py-1 text-right text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                />
                <span className="w-20 shrink-0 text-right text-xs text-zinc-400">{formatPrice(i.precio_venta * i.cantidad)}</span>
                <button
                  type="button"
                  onClick={() => quitarItem(i.producto_id, i.variante_id)}
                  className="shrink-0 rounded p-1 text-zinc-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
