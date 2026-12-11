'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { DayPicker } from 'react-day-picker'
import type { DateRange } from 'react-day-picker'
import { es } from 'react-day-picker/locale'
import 'react-day-picker/style.css'

function todayStr() {
  return new Date().toISOString().split('T')[0]
}
function weekStartStr() {
  const d = new Date()
  const diff = d.getDay() === 0 ? -6 : 1 - d.getDay()
  d.setDate(d.getDate() + diff)
  return d.toISOString().split('T')[0]
}
function monthStartStr() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0]
}
function toDate(iso: string) {
  return new Date(iso + 'T12:00:00')
}
function toStr(d: Date) {
  return d.toISOString().split('T')[0]
}
function fmtLabel(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
function fmtShort(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
  })
}

const PRESETS = [
  { label: 'Hoy', desde: todayStr, hasta: todayStr },
  { label: 'Esta semana', desde: weekStartStr, hasta: todayStr },
  { label: 'Este mes', desde: monthStartStr, hasta: todayStr },
]

export default function DateFilterBar() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const urlDesde = searchParams.get('desde') ?? todayStr()
  const urlHasta = searchParams.get('hasta') ?? todayStr()

  const [range, setRange] = useState<DateRange>({
    from: toDate(urlDesde),
    to: toDate(urlHasta),
  })
  const urlKey = `${urlDesde}|${urlHasta}`
  const [prevUrlKey, setPrevUrlKey] = useState(urlKey)

  // Resincroniza cuando cambia la URL (back/forward, otro filtro) sin pasar por
  // un efecto (ajustar estado durante el render, patrón recomendado por React).
  if (urlKey !== prevUrlKey) {
    setPrevUrlKey(urlKey)
    setRange({ from: toDate(urlDesde), to: toDate(urlHasta) })
  }

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  function navigate(d: string, h: string) {
    router.push(`/dashboard?desde=${d}&hasta=${h}`)
    setOpen(false)
  }

  function handleSelect(r: DateRange | undefined) {
    if (r) setRange(r)
  }

  function handleAplicar() {
    if (range?.from && range?.to) navigate(toStr(range.from), toStr(range.to))
  }

  const triggerLabel =
    urlDesde === urlHasta ? fmtLabel(urlDesde) : `${fmtShort(urlDesde)} – ${fmtShort(urlHasta)}`

  const pill = 'rounded-md px-3 py-1 text-xs font-medium transition'

  return (
    <div ref={ref} className="relative">
      {/* Trigger */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${
          open
            ? 'border-orange-400 bg-orange-400/10 text-orange-400'
            : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-zinc-500'
        }`}
      >
        <CalendarIcon />
        <span>{triggerLabel}</span>
        <ChevronIcon open={open} />
      </button>

      {/* Popover */}
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 rounded-xl border border-zinc-700 bg-zinc-900 p-4 shadow-2xl">
          {/* Presets */}
          <div className="mb-3 flex gap-1.5 border-b border-zinc-800 pb-3">
            {PRESETS.map((p) => {
              const active = urlDesde === p.desde() && urlHasta === p.hasta()
              return (
                <button
                  key={p.label}
                  onClick={() => {
                    const d = p.desde()
                    const h = p.hasta()
                    setRange({ from: toDate(d), to: toDate(h) })
                    navigate(d, h)
                  }}
                  className={`${pill} ${
                    active
                      ? 'bg-orange-400/10 text-orange-400'
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                  }`}
                >
                  {p.label}
                </button>
              )
            })}
          </div>

          {/* Calendar */}
          <DayPicker
            mode="range"
            selected={range}
            onSelect={handleSelect}
            locale={es}
            navLayout="around"
            disabled={{ after: new Date() }}
          />

          {/* Aplicar */}
          <div className="mt-2 border-t border-zinc-800 pt-3">
            <button
              onClick={handleAplicar}
              disabled={!range?.from || !range?.to}
              className="w-full rounded-lg bg-orange-500 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function CalendarIcon() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}
