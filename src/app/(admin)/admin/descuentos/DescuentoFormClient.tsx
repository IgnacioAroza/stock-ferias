'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createDescuento, updateDescuento } from './actions'
import type { Descuento } from './types'
import Button from '@/components/Button'

const INPUT =
  'rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 w-full dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:ring-zinc-700'

const LABEL = 'mb-1 block text-xs text-zinc-500 dark:text-zinc-400'

export default function DescuentoFormClient({ descuento }: { descuento: Descuento | null }) {
  const router = useRouter()
  const isEdit = descuento !== null

  const [codigo, setCodigo] = useState(descuento?.codigo ?? '')
  const [nombre, setNombre] = useState(descuento?.nombre ?? '')
  const [tipo, setTipo] = useState<Descuento['tipo']>(descuento?.tipo ?? 'porcentaje')
  const [valor, setValor] = useState(descuento?.valor?.toString() ?? '')
  const [activo, setActivo] = useState(descuento?.activo ?? true)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleGuardar = () => {
    setError(null)
    if (!codigo.trim()) { setError('El código es requerido.'); return }
    if (!nombre.trim()) { setError('El nombre es requerido.'); return }
    const valorNum = parseFloat(valor)
    if (valor === '' || isNaN(valorNum) || valorNum < 0) { setError('El valor es requerido.'); return }
    if (tipo === 'porcentaje' && valorNum > 100) { setError('El porcentaje no puede superar 100.'); return }

    startTransition(async () => {
      try {
        const data = { codigo, nombre, tipo, valor: valorNum, activo }
        if (isEdit) {
          await updateDescuento(descuento.id, data)
        } else {
          await createDescuento(data)
        }
        router.push('/admin/descuentos')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al guardar.')
      }
    })
  }

  return (
    <div className="flex max-w-lg flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
            Descuento · {isEdit ? 'editar' : 'nuevo'}
          </h1>
          {isEdit && (
            <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">{descuento.codigo} · {descuento.nombre}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/descuentos"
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

      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-[140px_1fr] gap-3">
            <div>
              <label className={LABEL}>código</label>
              <input
                value={codigo}
                onChange={e => setCodigo(e.target.value.toUpperCase())}
                required maxLength={20} placeholder="ej: 2X1LAP"
                className={INPUT + ' font-mono'}
              />
            </div>
            <div>
              <label className={LABEL}>nombre</label>
              <input
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                required maxLength={60} placeholder="ej: 2x1 en Lápices Infinitos"
                className={INPUT}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>tipo</label>
              <select
                value={tipo}
                onChange={e => setTipo(e.target.value as Descuento['tipo'])}
                className={INPUT}
              >
                <option value="porcentaje">% de descuento</option>
                <option value="monto_fijo">monto fijo</option>
              </select>
            </div>
            <div>
              <label className={LABEL}>{tipo === 'porcentaje' ? 'porcentaje (%)' : 'monto ($)'}</label>
              <div className="relative">
                {tipo === 'monto_fijo' && (
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">$</span>
                )}
                <input
                  type="number" value={valor} onChange={e => setValor(e.target.value)}
                  min={0} max={tipo === 'porcentaje' ? 100 : undefined} step="0.01" placeholder="0"
                  className={INPUT + (tipo === 'monto_fijo' ? ' pl-7' : '')}
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input type="checkbox" checked={activo} onChange={e => setActivo(e.target.checked)} className="h-4 w-4 accent-violet-400" />
            descuento activo
          </label>
        </div>
      </div>
    </div>
  )
}
