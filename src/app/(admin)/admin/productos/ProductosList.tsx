'use client'

import React, { useState, useEffect, useTransition, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toggleProductoActivo, eliminarProducto } from './actions'
import type { Producto, CategoriaSimple } from './types'
import CategoriaSelect from '@/components/CategoriaSelect'
import RowActions from '@/components/RowActions'
import Button from '@/components/Button'
import EstadoFiltro from '@/components/EstadoFiltro'

function formatPrice(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

export default function ProductosList({
  productos,
  categorias,
}: {
  productos: Producto[]
  categorias: CategoriaSimple[]
}) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<'activos' | 'todos' | 'inactivos'>('activos')
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [optimisticActivos, setOptimisticActivos] = useState<Record<number, boolean>>({})
  const [ocultos, setOcultos] = useState<Set<number>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  const toggleExpand = (id: number) =>
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })

  const totalVariantes = useMemo(
    () => productos.reduce((sum, p) => sum + p.producto_variantes.filter(v => v.activo).length, 0),
    [productos]
  )

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return productos.filter(p => {
      if (ocultos.has(p.id)) return false
      if (q && !p.codigo.toLowerCase().includes(q) && !p.detalle.toLowerCase().includes(q)) return false
      if (categoriaFiltro && p.categoria_id?.toString() !== categoriaFiltro) return false
      const isActivo = optimisticActivos[p.id] ?? p.activo
      if (estadoFiltro === 'activos' && !isActivo) return false
      if (estadoFiltro === 'inactivos' && isActivo) return false
      return true
    })
  }, [productos, search, categoriaFiltro, estadoFiltro, optimisticActivos, ocultos])

  const handleToggle = (id: number, activo: boolean) => {
    setOptimisticActivos(prev => ({ ...prev, [id]: activo }))
    startTransition(async () => {
      try {
        await toggleProductoActivo(id, activo)
      } catch {
        setOptimisticActivos(prev => ({ ...prev, [id]: !activo }))
      }
    })
  }

  const handleDelete = (id: number) => {
    setError(null)
    setOcultos(prev => new Set(prev).add(id))
    startTransition(async () => {
      try {
        await eliminarProducto(id)
      } catch (err) {
        setOcultos(prev => { const next = new Set(prev); next.delete(id); return next })
        setError(err instanceof Error ? err.message : 'Error al eliminar.')
      }
    })
  }

  return (
    <>
      {/* Header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Productos</h1>
          <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
            catálogo · {productos.length} productos · {totalVariantes} variantes
          </p>
        </div>
        <Button href="/admin/productos/nuevo">+ nuevo producto</Button>
      </div>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </p>
      )}

      {/* Filters */}
      <div className="mb-4 flex gap-3">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500">
            <SearchIcon />
          </span>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="buscar nombre o código..."
            className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500"
          />
        </div>
        <CategoriaSelect
          categorias={categorias}
          value={categoriaFiltro}
          onChange={setCategoriaFiltro}
          placeholder="· Todas las categorías"
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500"
        />
        <EstadoFiltro
          value={estadoFiltro}
          onChange={setEstadoFiltro}
          labels={{ activos: 'Activos', todos: 'Todos', inactivos: 'Inactivos' }}
        />
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">
            {productos.length === 0 ? 'No hay productos todavía.' : 'Ningún producto coincide con los filtros.'}
          </p>
          {productos.length === 0 && (
            <Link
              href="/admin/productos/nuevo"
              className="mt-3 block text-sm font-medium text-zinc-600 underline underline-offset-2 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Crear el primero
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                <th className="w-14 px-3 py-3">FOTO</th>
                <th className="px-3 py-3">CÓDIGO</th>
                <th className="px-3 py-3">NOMBRE</th>
                <th className="px-3 py-3">CATEGORÍA</th>
                <th className="px-3 py-3 text-center">VAR.</th>
                <th className="px-3 py-3 text-right">STOCK</th>
                <th className="px-3 py-3 text-right">COSTO</th>
                <th className="px-3 py-3 text-right">PRECIO</th>
                <th className="px-3 py-3 text-right">MARGEN</th>
                <th className="w-10 px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => {
                const isActivo = optimisticActivos[p.id] ?? p.activo
                const activeVariantes = p.producto_variantes.filter(v => v.activo)
                const stockTotal = p.tiene_variantes
                  ? activeVariantes.reduce((s, v) => s + v.stock, 0)
                  : (p.stock ?? 0)
                const margen =
                  !p.tiene_variantes && p.precio_venta != null && p.costo_unitario > 0
                    ? ((p.precio_venta - p.costo_unitario) / p.costo_unitario * 100).toFixed(2)
                    : null

                const isExpanded = expanded.has(p.id)

                return (
                  <React.Fragment key={p.id}>
                  <tr
                    className={`border-b border-zinc-100 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/40 ${!isActivo ? 'opacity-50' : ''}`}
                  >
                    {/* Foto */}
                    <td className="px-3 py-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-dashed border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800">
                        {p.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.foto_url} alt="" className="h-10 w-10 rounded-md object-cover" />
                        ) : (
                          <PhotoPlaceholderIcon />
                        )}
                      </div>
                    </td>
                    {/* Código */}
                    <td className="px-3 py-2.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {p.codigo}
                    </td>
                    {/* Nombre */}
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-zinc-900 dark:text-zinc-50">{p.detalle}</span>
                      {!isActivo && (
                        <span className="ml-2 rounded border border-zinc-300 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:border-zinc-600 dark:text-zinc-500">
                          inactivo
                        </span>
                      )}
                    </td>
                    {/* Categoría */}
                    <td className="px-3 py-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {p.categorias?.nombre ?? '—'}
                    </td>
                    {/* VAR */}
                    <td className="px-3 py-2.5 text-center">
                      {p.tiene_variantes ? (
                        <button
                          onClick={() => toggleExpand(p.id)}
                          className="inline-flex items-center gap-1 font-medium text-blue-500 transition hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                          title={expanded.has(p.id) ? 'Colapsar variantes' : 'Ver variantes'}
                        >
                          <ChevronIcon open={expanded.has(p.id)} />
                          {activeVariantes.length}
                        </button>
                      ) : (
                        <span className="text-zinc-300 dark:text-zinc-600">—</span>
                      )}
                    </td>
                    {/* Stock */}
                    <td className={`px-3 py-2.5 text-right font-medium ${stockTotal === 0 ? 'text-orange-400' : 'text-zinc-700 dark:text-zinc-300'}`}>
                      {stockTotal}
                    </td>
                    {/* Costo */}
                    <td className="px-3 py-2.5 text-right text-zinc-500 dark:text-zinc-400">
                      {p.costo_unitario > 0 ? formatPrice(p.costo_unitario) : '—'}
                    </td>
                    {/* Precio */}
                    <td className="px-3 py-2.5 text-right font-medium text-zinc-900 dark:text-zinc-100">
                      {p.tiene_variantes ? (
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">variantes</span>
                      ) : p.precio_venta != null ? (
                        formatPrice(p.precio_venta)
                      ) : (
                        '—'
                      )}
                    </td>
                    {/* Margen */}
                    <td className="px-3 py-2.5 text-right">
                      {margen !== null ? (
                        <span className={`text-xs font-medium ${parseFloat(margen) >= 0 ? 'text-emerald-500 dark:text-emerald-400' : 'text-red-400'}`}>
                          +{margen}%
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-300 dark:text-zinc-600">—</span>
                      )}
                    </td>
                    {/* Acciones */}
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end">
                        <RowActions
                          onEdit={() => router.push(`/admin/productos/${p.id}`)}
                          activo={isActivo}
                          onToggleActivo={() => handleToggle(p.id, !isActivo)}
                          onDelete={() => handleDelete(p.id)}
                          deleteConfirmMessage={`¿Eliminar "${p.detalle}" definitivamente? Esta acción no se puede deshacer. Si el producto tiene ventas o movimientos de stock registrados, se va a rechazar y hay que desactivarlo en su lugar.`}
                          isPending={isPending}
                        />
                      </div>
                    </td>
                  </tr>

                  {/* Sub-filas de variantes */}
                  {isExpanded && p.tiene_variantes && p.producto_variantes.map(v => {
                    const varMargen = v.costo_unitario && v.costo_unitario > 0
                      ? ((v.precio_venta - v.costo_unitario) / v.costo_unitario * 100).toFixed(2)
                      : null
                    return (
                      <tr
                        key={`v-${v.id}`}
                        className={`border-b border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/20 ${!v.activo ? 'opacity-40' : ''}`}
                      >
                        {/* Foto variante */}
                        <td className="pl-6 pr-2 py-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded border border-dashed border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
                            {v.foto_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={v.foto_url} alt="" className="h-8 w-8 rounded object-cover" />
                            ) : (
                              <PhotoPlaceholderIcon />
                            )}
                          </div>
                        </td>
                        {/* Código — vacío */}
                        <td className="px-3 py-2 text-xs text-zinc-300 dark:text-zinc-600">·</td>
                        {/* Nombre variante */}
                        <td className="px-3 py-2">
                          <span className="text-sm text-zinc-600 dark:text-zinc-400">↳ {v.nombre}</span>
                          {!v.activo && (
                            <span className="ml-2 rounded border border-zinc-200 px-1 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400 dark:border-zinc-700">
                              inactivo
                            </span>
                          )}
                        </td>
                        {/* Categoría */}
                        <td className="px-3 py-2 text-zinc-300 dark:text-zinc-600">—</td>
                        {/* VAR */}
                        <td className="px-3 py-2 text-zinc-300 dark:text-zinc-600 text-center">—</td>
                        {/* Stock */}
                        <td className={`px-3 py-2 text-right font-medium ${v.stock === 0 ? 'text-orange-400' : 'text-zinc-700 dark:text-zinc-300'}`}>
                          {v.stock}
                        </td>
                        {/* Costo */}
                        <td className="px-3 py-2 text-right text-zinc-500 dark:text-zinc-400">
                          {v.costo_unitario && v.costo_unitario > 0 ? formatPrice(v.costo_unitario) : '—'}
                        </td>
                        {/* Precio */}
                        <td className="px-3 py-2 text-right font-medium text-zinc-900 dark:text-zinc-100">
                          {formatPrice(v.precio_venta)}
                        </td>
                        {/* Margen */}
                        <td className="px-3 py-2 text-right">
                          {varMargen !== null ? (
                            <span className={`text-xs font-medium ${parseFloat(varMargen) >= 0 ? 'text-emerald-500 dark:text-emerald-400' : 'text-red-400'}`}>
                              +{varMargen}%
                            </span>
                          ) : (
                            <span className="text-xs text-zinc-300 dark:text-zinc-600">—</span>
                          )}
                        </td>
                        {/* Sin menú en sub-filas */}
                        <td className="px-3 py-2" />
                      </tr>
                    )
                  })}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Footer */}
      {filtered.length > 0 && (
        <p className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">
          mostrando {filtered.length} de {productos.length} productos
        </p>
      )}
    </>
  )
}

function SearchIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}
      strokeLinecap="round" strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

function PhotoPlaceholderIcon() {
  return (
    <svg className="h-4 w-4 text-zinc-300 dark:text-zinc-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  )
}
