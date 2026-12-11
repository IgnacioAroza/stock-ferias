'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import { DayPicker } from 'react-day-picker'
import type { DateRange } from 'react-day-picker'
import { es } from 'react-day-picker/locale'
import 'react-day-picker/style.css'
import type { Vendedor, MetodoPago } from './types'
import Button from '@/components/Button'

function isoDate(d: Date) {
  return d.toISOString().split('T')[0]
}

function shortDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
}

export default function ReportesFilterBar({
  vendedores,
  metodos,
}: {
  vendedores: Vendedor[]
  metodos: MetodoPago[]
}) {
  const router = useRouter()
  const sp = useSearchParams()
  const [showPicker, setShowPicker] = useState(false)
  const [, startTransition] = useTransition()

  const today = isoDate(new Date())
  const desde = sp.get('desde') ?? today
  const hasta = sp.get('hasta') ?? today

  const [range, setRange] = useState<DateRange | undefined>({
    from: new Date(desde + 'T12:00:00'),
    to: new Date(hasta + 'T12:00:00'),
  })

  function push(params: Record<string, string>) {
    const next = new URLSearchParams(sp.toString())
    Object.entries(params).forEach(([k, v]) => {
      if (v === 'all' || v === '') next.delete(k)
      else next.set(k, v)
    })
    startTransition(() => router.push(`/reportes?${next.toString()}`))
  }

  function handleSelect(r: DateRange | undefined) {
    setRange(r)
  }

  function handleAplicar() {
    if (range?.from && range?.to) {
      push({ desde: isoDate(range.from), hasta: isoDate(range.to) })
      setShowPicker(false)
    }
  }

  const rangeLabel = desde === hasta ? shortDate(desde) : `${shortDate(desde)} → ${shortDate(hasta)}`

  return (
    <div className="relative flex flex-wrap items-center gap-2">
      {/* Date range */}
      <button
        onClick={() => setShowPicker(s => !s)}
        className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500"
      >
        <svg className="h-3.5 w-3.5 shrink-0 text-zinc-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        {rangeLabel}
      </button>

      {showPicker && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowPicker(false)} />
          <div className="absolute left-0 top-10 z-50 rounded-xl border border-zinc-700 bg-zinc-900 p-3 shadow-xl">
            <DayPicker
              mode="range"
              navLayout="around"
              selected={range}
              onSelect={handleSelect}
              locale={es}
            />
            <div className="mt-2 border-t border-zinc-800 pt-3">
              <Button onClick={handleAplicar} disabled={!range?.from || !range?.to} className="w-full">
                Aplicar
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Vendedor */}
      <select
        value={sp.get('vendedor_id') ?? 'all'}
        onChange={e => push({ vendedor_id: e.target.value })}
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500 focus:outline-none"
      >
        <option value="all">Todos los vendedores</option>
        {vendedores.map(v => (
          <option key={v.id} value={v.id}>{v.nombre}</option>
        ))}
      </select>

      {/* Método de pago */}
      <select
        value={sp.get('metodo_id') ?? 'all'}
        onChange={e => push({ metodo_id: e.target.value })}
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500 focus:outline-none"
      >
        <option value="all">Todos los métodos</option>
        {metodos.map(m => (
          <option key={m.id} value={String(m.id)}>{m.nombre}</option>
        ))}
      </select>

      {/* Estado */}
      <select
        value={sp.get('estado') ?? 'all'}
        onChange={e => push({ estado: e.target.value })}
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500 focus:outline-none"
      >
        <option value="all">Todos los estados</option>
        <option value="cobrado">Cobrado</option>
        <option value="cancelado">Cancelado</option>
        <option value="pendiente">Pendiente</option>
      </select>
    </div>
  )
}
