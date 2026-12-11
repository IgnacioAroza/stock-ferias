'use client'

import { useState, useEffect, useTransition, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toggleComboActivo, eliminarCombo } from './actions'
import type { Combo } from './types'
import RowActions from '@/components/RowActions'
import Button from '@/components/Button'
import EstadoFiltro from '@/components/EstadoFiltro'

function formatPrice(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function itemLabel(item: Combo['combo_items'][number]) {
  const nombre = item.producto?.detalle ?? '(producto eliminado)'
  const variante = item.variante?.nombre ? ` — ${item.variante.nombre}` : ''
  return `${item.cantidad}× ${nombre}${variante}`
}

export default function CombosList({ combos }: { combos: Combo[] }) {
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
    return combos.filter(c => {
      if (ocultos.has(c.id)) return false
      if (q && !c.nombre.toLowerCase().includes(q)) return false
      const isActivo = optimisticActivos[c.id] ?? c.activo
      if (estadoFiltro === 'activos' && !isActivo) return false
      if (estadoFiltro === 'inactivos' && isActivo) return false
      return true
    })
  }, [combos, search, estadoFiltro, optimisticActivos, ocultos])

  const handleToggle = (id: number, activo: boolean) => {
    setOptimisticActivos(prev => ({ ...prev, [id]: activo }))
    startTransition(async () => {
      try {
        await toggleComboActivo(id, activo)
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
        await eliminarCombo(id)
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
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Combos</h1>
          <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
            promos de varios productos a un precio fijo · {combos.length} combos
          </p>
        </div>
        <Button href="/admin/combos/nuevo">+ nuevo combo</Button>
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
            placeholder="buscar combo..."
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
            {combos.length === 0 ? 'No hay combos todavía.' : 'Ningún combo coincide con los filtros.'}
          </p>
          {combos.length === 0 && (
            <Link
              href="/admin/combos/nuevo"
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
                <th className="px-3 py-3">NOMBRE</th>
                <th className="px-3 py-3">INCLUYE</th>
                <th className="px-3 py-3 text-right">PRECIO</th>
                <th className="w-10 px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => {
                const isActivo = optimisticActivos[c.id] ?? c.activo
                return (
                  <tr
                    key={c.id}
                    className={`border-b border-zinc-100 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/40 ${!isActivo ? 'opacity-50' : ''}`}
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-dashed border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800">
                        {c.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.foto_url} alt="" className="h-10 w-10 rounded-md object-cover" />
                        ) : (
                          <span className="text-sm">🎁</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-zinc-900 dark:text-zinc-50">{c.nombre}</span>
                      {!isActivo && (
                        <span className="ml-2 rounded border border-zinc-300 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:border-zinc-600 dark:text-zinc-500">
                          inactivo
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {c.combo_items.map(itemLabel).join(' · ')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-zinc-900 dark:text-zinc-100">
                      {formatPrice(c.precio)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end">
                        <RowActions
                          onEdit={() => router.push(`/admin/combos/${c.id}`)}
                          activo={isActivo}
                          onToggleActivo={() => handleToggle(c.id, !isActivo)}
                          onDelete={() => handleDelete(c.id)}
                          deleteConfirmMessage={`¿Eliminar el combo "${c.nombre}" definitivamente? Esta acción no se puede deshacer. Si tiene ventas registradas, se va a rechazar y hay que desactivarlo en su lugar.`}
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
          mostrando {filtered.length} de {combos.length} combos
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
