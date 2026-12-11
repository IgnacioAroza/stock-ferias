'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import { DayPicker } from 'react-day-picker'
import type { DateRange } from 'react-day-picker'
import { es } from 'react-day-picker/locale'
import 'react-day-picker/style.css'
import Button from '@/components/Button'

const TIPOS = [
  { value: 'venta', label: 'Venta' },
  { value: 'cancelacion_venta', label: 'Reversión' },
  { value: 'ingreso', label: 'Ingreso' },
  { value: 'ajuste', label: 'Ajuste' },
  { value: 'merma', label: 'Merma' },
]

function isoDate(d: Date) {
  return d.toISOString().split('T')[0]
}

function shortDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
}

export default function StockFilterBar({ productos }: { productos: { id: number; detalle: string }[] }) {
  const router = useRouter()
  const sp = useSearchParams()
  const [showPicker, setShowPicker] = useState(false)
  const [, startTransition] = useTransition()

  const desde = sp.get('desde') ?? ''
  const hasta = sp.get('hasta') ?? ''

  const [range, setRange] = useState<DateRange | undefined>(
    desde && hasta ? { from: new Date(desde + 'T12:00:00'), to: new Date(hasta + 'T12:00:00') } : undefined
  )

  function push(params: Record<string, string>) {
    const next = new URLSearchParams(sp.toString())
    Object.entries(params).forEach(([k, v]) => {
      if (v === 'all' || v === '') next.delete(k)
      else next.set(k, v)
    })
    startTransition(() => router.push(`/stock?${next.toString()}`))
  }

  function handleAplicar() {
    if (range?.from && range?.to) {
      push({ desde: isoDate(range.from), hasta: isoDate(range.to) })
      setShowPicker(false)
    }
  }

  function handleLimpiarFecha() {
    setRange(undefined)
    push({ desde: '', hasta: '' })
    setShowPicker(false)
  }

  const rangeLabel = !desde || !hasta
    ? 'Todas las fechas'
    : desde === hasta
    ? shortDate(desde)
    : `${shortDate(desde)} → ${shortDate(hasta)}`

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
              onSelect={setRange}
              locale={es}
            />
            <div className="mt-2 flex gap-2 border-t border-zinc-800 pt-3">
              <Button variant="secondary" onClick={handleLimpiarFecha} className="flex-1">
                Todas
              </Button>
              <Button onClick={handleAplicar} disabled={!range?.from || !range?.to} className="flex-1">
                Aplicar
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Tipo de movimiento */}
      <select
        value={sp.get('tipo') ?? 'all'}
        onChange={e => push({ tipo: e.target.value })}
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500 focus:outline-none"
      >
        <option value="all">Todos los tipos</option>
        {TIPOS.map(t => (
          <option key={t.value} value={t.value}>{t.label}</option>
        ))}
      </select>

      {/* Producto */}
      <select
        value={sp.get('producto_id') ?? 'all'}
        onChange={e => push({ producto_id: e.target.value })}
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500 focus:outline-none"
      >
        <option value="all">Todos los productos</option>
        {productos.map(p => (
          <option key={p.id} value={p.id}>{p.detalle}</option>
        ))}
      </select>
    </div>
  )
}
