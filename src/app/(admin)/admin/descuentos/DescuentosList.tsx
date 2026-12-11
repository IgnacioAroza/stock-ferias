'use client'

import { useState, useEffect, useTransition, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toggleDescuentoActivo, eliminarDescuento } from './actions'
import type { Descuento } from './types'
import RowActions from '@/components/RowActions'
import Button from '@/components/Button'
import EstadoFiltro from '@/components/EstadoFiltro'

function formatValor(d: Descuento) {
  return d.tipo === 'porcentaje' ? `-${d.valor}%` : `-$${d.valor.toLocaleString('es-AR')}`
}

export default function DescuentosList({ descuentos }: { descuentos: Descuento[] }) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<'activos' | 'todos' | 'inactivos'>('activos')
  const [optimisticActivos, setOptimisticActivos] = useState<Record<number, boolean>>({})
  const [ocultos, setOcultos] = useState<Set<number>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return descuentos.filter(d => {
      if (ocultos.has(d.id)) return false
      if (q && !d.nombre.toLowerCase().includes(q) && !d.codigo.toLowerCase().includes(q)) return false
      const isActivo = optimisticActivos[d.id] ?? d.activo
      if (estadoFiltro === 'activos' && !isActivo) return false
      if (estadoFiltro === 'inactivos' && isActivo) return false
      return true
    })
  }, [descuentos, search, estadoFiltro, optimisticActivos, ocultos])

  const handleToggle = (id: number, activo: boolean) => {
    setOptimisticActivos(prev => ({ ...prev, [id]: activo }))
    startTransition(async () => {
      try {
        await toggleDescuentoActivo(id, activo)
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
        await eliminarDescuento(id)
      } catch (err) {
        setOcultos(prev => { const next = new Set(prev); next.delete(id); return next })
        setError(err instanceof Error ? err.message : 'Error al eliminar.')
      }
    })
  }

  return (
    <>
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Descuentos</h1>
          <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
            catálogo de descuentos y promociones que el vendedor aplica desde el pedido · {descuentos.length}
          </p>
        </div>
        <Button href="/admin/descuentos/nuevo">+ nuevo descuento</Button>
      </div>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="mb-4 flex gap-3">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500">
            <SearchIcon />
          </span>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="buscar por nombre o código..."
            className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500"
          />
        </div>
        <EstadoFiltro
          value={estadoFiltro}
          onChange={setEstadoFiltro}
          labels={{ activos: 'Activos', todos: 'Todos', inactivos: 'Inactivos' }}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">
            {descuentos.length === 0 ? 'No hay descuentos todavía.' : 'Ningún descuento coincide con los filtros.'}
          </p>
          {descuentos.length === 0 && (
            <Link
              href="/admin/descuentos/nuevo"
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
                <th className="px-3 py-3">CÓDIGO</th>
                <th className="px-3 py-3">NOMBRE</th>
                <th className="px-3 py-3 text-right">VALOR</th>
                <th className="w-10 px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map(d => {
                const isActivo = optimisticActivos[d.id] ?? d.activo
                return (
                  <tr
                    key={d.id}
                    className={`border-b border-zinc-100 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/40 ${!isActivo ? 'opacity-50' : ''}`}
                  >
                    <td className="px-3 py-2.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">{d.codigo}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-50">
                        <span className="text-violet-400">🏷️</span>
                        {d.nombre}
                      </span>
                      {!isActivo && (
                        <span className="ml-2 rounded border border-zinc-300 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:border-zinc-600 dark:text-zinc-500">
                          inactivo
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-violet-500 dark:text-violet-400">
                      {formatValor(d)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end">
                        <RowActions
                          onEdit={() => router.push(`/admin/descuentos/${d.id}`)}
                          activo={isActivo}
                          onToggleActivo={() => handleToggle(d.id, !isActivo)}
                          onDelete={() => handleDelete(d.id)}
                          deleteConfirmMessage={`¿Eliminar el descuento "${d.nombre}" definitivamente? Esta acción no se puede deshacer. Si tiene ventas registradas, se va a rechazar y hay que desactivarlo en su lugar.`}
                          isPending={isPending}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > 0 && (
        <p className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">
          mostrando {filtered.length} de {descuentos.length} descuentos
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
