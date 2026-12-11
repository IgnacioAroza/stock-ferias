'use client'

import { useState } from 'react'

export type EstadoFiltroValue = 'activos' | 'todos' | 'inactivos'

const ORDEN: EstadoFiltroValue[] = ['activos', 'todos', 'inactivos']

const DOT: Record<EstadoFiltroValue, string> = {
  activos: 'bg-emerald-500',
  todos: 'bg-zinc-400 dark:bg-zinc-500',
  inactivos: 'bg-red-500',
}

const TEXT: Record<EstadoFiltroValue, string> = {
  activos: 'text-emerald-600 dark:text-emerald-400',
  todos: 'text-zinc-600 dark:text-zinc-400',
  inactivos: 'text-red-600 dark:text-red-400',
}

export default function EstadoFiltro({
  value,
  onChange,
  labels,
}: {
  value: EstadoFiltroValue
  onChange: (value: EstadoFiltroValue) => void
  labels: Record<EstadoFiltroValue, string>
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500"
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[value]}`} />
        <span className={TEXT[value]}>{labels[value]}</span>
        <svg className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-50 mt-1 min-w-full overflow-hidden whitespace-nowrap rounded-lg border border-zinc-200 bg-white py-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
            {ORDEN.map(v => (
              <button
                key={v}
                type="button"
                onClick={() => { onChange(v); setOpen(false) }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[v]}`} />
                <span className={TEXT[v]}>{labels[v]}</span>
                {v === value && <span className="ml-auto text-xs text-zinc-400 dark:text-zinc-500">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
