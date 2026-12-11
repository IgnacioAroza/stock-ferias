'use client'

import { useState, useTransition } from 'react'
import { updateMetodoPago, toggleMetodoPago, createMetodoPago } from './actions'
import Button from '@/components/Button'

type MetodoPago = {
  id: number
  nombre: string
  ajuste_porcentaje: number
  activo: boolean
  orden: number
}

function AjusteBadge({ value }: { value: number }) {
  if (value === 0)
    return <span className="text-xs text-zinc-500">Sin ajuste</span>
  if (value < 0)
    return (
      <span className="rounded-md border border-green-400/20 bg-green-400/10 px-2 py-0.5 text-xs text-green-400">
        Descuento {Math.abs(value)}%
      </span>
    )
  return (
    <span className="rounded-md border border-orange-400/20 bg-orange-400/10 px-2 py-0.5 text-xs text-orange-400">
      Recargo +{value}%
    </span>
  )
}

function AjustePreview({ value }: { value: number }) {
  const base = 1000
  const total = base * (1 + value / 100)
  const diff = total - base

  if (value === 0)
    return <p className="text-xs text-zinc-500">Un pedido de $1.000 cobra $1.000</p>
  return (
    <p className="text-xs text-zinc-500">
      Un pedido de $1.000 cobra{' '}
      <span className={value < 0 ? 'text-green-400' : 'text-orange-400'}>
        ${total.toLocaleString('es-AR', { maximumFractionDigits: 0 })}
      </span>{' '}
      ({value < 0 ? '-' : '+'}${Math.abs(diff).toLocaleString('es-AR', { maximumFractionDigits: 0 })})
    </p>
  )
}

export default function MetodosPagoList({ metodos: inicial }: { metodos: MetodoPago[] }) {
  const [metodos, setMetodos] = useState(inicial)
  const [editando, setEditando] = useState<MetodoPago | null>(null)
  const [creando, setCreando] = useState(false)
  const [nombre, setNombre] = useState('')
  const [ajusteStr, setAjusteStr] = useState('0')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const ajusteParsed = parseFloat(ajusteStr)
  const ajusteValido = !isNaN(ajusteParsed)

  function abrirEditar(m: MetodoPago) {
    setEditando(m)
    setNombre(m.nombre)
    setAjusteStr(String(m.ajuste_porcentaje))
    setError(null)
  }

  function cerrarEditar() {
    setEditando(null)
    setError(null)
  }

  function abrirCrear() {
    setCreando(true)
    setNombre('')
    setAjusteStr('0')
    setError(null)
  }

  function cerrarCrear() {
    setCreando(false)
    setError(null)
  }

  function handleCrear() {
    if (!nombre.trim() || !ajusteValido) return
    setError(null)
    startTransition(async () => {
      try {
        await createMetodoPago(nombre.trim(), ajusteParsed)
        // Recargar la lista desde el servidor
        window.location.reload()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo crear. Intentá de nuevo.')
      }
    })
  }

  function handleGuardar() {
    if (!editando || !nombre.trim() || !ajusteValido) return
    setError(null)
    startTransition(async () => {
      try {
        await updateMetodoPago(editando.id, nombre.trim(), ajusteParsed)
        setMetodos(prev =>
          prev.map(m => m.id === editando.id ? { ...m, nombre: nombre.trim(), ajuste_porcentaje: ajusteParsed } : m)
        )
        cerrarEditar()
      } catch {
        setError('No se pudo guardar. Intentá de nuevo.')
      }
    })
  }

  function handleToggle(m: MetodoPago) {
    startTransition(async () => {
      try {
        await toggleMetodoPago(m.id, !m.activo)
        setMetodos(prev =>
          prev.map(p => p.id === m.id ? { ...p, activo: !m.activo } : p)
        )
      } catch {
        // no-op: el toggle simplemente no cambia visualmente
      }
    })
  }

  return (
    <>
      <div className="flex justify-end">
        <Button onClick={abrirCrear}>+ Nuevo método</Button>
      </div>

      <div className="space-y-2">
        {metodos.length === 0 && (
          <p className="py-8 text-center text-sm text-zinc-600">
            No hay métodos de pago. Creá el primero con el botón de arriba.
          </p>
        )}
        {metodos.map(m => (
          <div
            key={m.id}
            className={`flex items-center gap-4 rounded-xl border p-4 transition ${
              m.activo
                ? 'border-zinc-800 bg-zinc-900'
                : 'border-zinc-800/40 bg-zinc-900/40 opacity-50'
            }`}
          >
            {/* Info */}
            <div className="flex-1 space-y-1">
              <p className="font-medium text-zinc-100">{m.nombre}</p>
              <AjusteBadge value={m.ajuste_porcentaje} />
            </div>

            {/* Editar */}
            <button
              onClick={() => abrirEditar(m)}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
            >
              Editar
            </button>

            {/* Toggle activo */}
            <button
              onClick={() => handleToggle(m)}
              disabled={isPending}
              aria-label={m.activo ? 'Desactivar' : 'Activar'}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                m.activo ? 'bg-orange-400' : 'bg-zinc-700'
              } disabled:opacity-50`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  m.activo ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      {/* Modal de creación */}
      {creando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
            <h2 className="mb-5 text-base font-semibold text-zinc-100">
              Nuevo método de pago
            </h2>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">Nombre</label>
                <input
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                  placeholder="ej: Efectivo"
                  autoFocus
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Ajuste (%) — negativo = descuento, positivo = recargo
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={ajusteStr}
                  onChange={e => setAjusteStr(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                />
                <div className="mt-2">
                  {ajusteValido
                    ? <AjustePreview value={ajusteParsed} />
                    : <p className="text-xs text-red-400">Ingresá un número válido (ej: -5, 0, 3)</p>
                  }
                </div>
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={cerrarCrear}
                disabled={isPending}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
              >
                Cancelar
              </button>
              <Button onClick={handleCrear} disabled={isPending || !nombre.trim() || !ajusteValido}>
                {isPending ? 'Creando…' : 'Crear'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de edición */}
      {editando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
            <h2 className="mb-5 text-base font-semibold text-zinc-100">
              Editar método de pago
            </h2>

            <div className="space-y-4">
              {/* Nombre */}
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">Nombre</label>
                <input
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                  placeholder="ej: Efectivo"
                />
              </div>

              {/* Ajuste */}
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Ajuste (%) — negativo = descuento, positivo = recargo
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={ajusteStr}
                  onChange={e => setAjusteStr(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                />
                <div className="mt-2">
                  {ajusteValido
                    ? <AjustePreview value={ajusteParsed} />
                    : <p className="text-xs text-red-400">Ingresá un número válido (ej: -5, 0, 3)</p>
                  }
                </div>
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={cerrarEditar}
                disabled={isPending}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
              >
                Cancelar
              </button>
              <Button onClick={handleGuardar} disabled={isPending || !nombre.trim() || !ajusteValido}>
                {isPending ? 'Guardando…' : 'Guardar'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
