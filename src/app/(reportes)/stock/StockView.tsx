'use client'

import { Suspense, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { registrarMovimiento } from './actions'
import Button from '@/components/Button'
import ExportButtons from '@/components/ExportButtons'
import StockFilterBar from './StockFilterBar'
import StockActualExport from './StockActualExport'
import { buildStockRows } from './buildRows'

type TipoMov = 'venta' | 'cancelacion_venta' | 'ingreso' | 'ajuste' | 'merma'
type TipoManual = 'ingreso' | 'ajuste' | 'merma'

type Movimiento = {
  id: number
  created_at: string
  tipo: TipoMov
  cantidad: number
  motivo: string | null
  producto_nombre: string
  variante_nombre: string | null
  usuario_nombre: string | null
}

type Variante = { id: number; nombre: string; stock: number; activo: boolean; foto_url: string | null }

type Producto = {
  id: number
  codigo: string
  detalle: string
  tiene_variantes: boolean
  stock: number | null
  foto_url: string | null
  variantes: Variante[]
  stock_total: number
}

type StockActualRow = {
  key: string
  producto: string
  variante: string | null
  stock: number
  foto_url: string | null
}

function buildStockActualRows(productos: Producto[]): StockActualRow[] {
  return productos.flatMap((p): StockActualRow[] => {
    if (p.tiene_variantes) {
      return p.variantes
        .filter((v) => v.activo)
        .map((v) => ({
          key: `${p.id}-${v.id}`,
          producto: p.detalle,
          variante: v.nombre,
          stock: v.stock,
          foto_url: v.foto_url ?? p.foto_url,
        }))
    }
    return [{ key: String(p.id), producto: p.detalle, variante: null, stock: p.stock ?? 0, foto_url: p.foto_url }]
  })
}

// ── Tipo config ────────────────────────────────────────────────────────────────

const TIPO_META: Record<TipoMov, { label: string; color: string; icon: React.ReactNode }> = {
  venta:             { label: 'venta',     color: 'text-red-400',    icon: <ArrowDown /> },
  cancelacion_venta: { label: 'reversión', color: 'text-blue-400',   icon: <Revert /> },
  ingreso:           { label: 'ingreso',   color: 'text-green-400',  icon: <ArrowUp /> },
  ajuste:            { label: 'ajuste',    color: 'text-zinc-400',   icon: <Equals /> },
  merma:             { label: 'merma',     color: 'text-orange-400', icon: <Cross /> },
}

const MODAL_META: Record<TipoManual, { title: string; desc: string; cantLabel: string; placeholder: string; cantHelp?: string }> = {
  ingreso: {
    title: 'Registrar ingreso',
    desc: 'Agregá stock por compra de mercadería o devolución.',
    cantLabel: 'Cantidad a agregar',
    placeholder: 'ej: lote 23/05',
  },
  merma: {
    title: 'Registrar merma',
    desc: 'Descontá stock por rotura, pérdida o deterioro.',
    cantLabel: 'Cantidad a descontar',
    placeholder: 'ej: rotura caja',
  },
  ajuste: {
    title: 'Ajuste de inventario',
    desc: 'Corrección manual. Positivo para agregar, negativo para reducir.',
    cantLabel: 'Cantidad',
    cantHelp: 'Negativo = reduce stock  /  Positivo = agrega',
    placeholder: 'ej: recuento inventario',
  },
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatFecha(iso: string) {
  const d = new Date(iso)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return { fecha: `${dd}/${mm}`, hora: `${hh}:${min}` }
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function StockView({ movimientos, productos }: { movimientos: Movimiento[]; productos: Producto[] }) {
  const [modal, setModal] = useState<TipoManual | null>(null)
  const [busqueda, setBusqueda] = useState('')

  const stockActual = buildStockActualRows(productos)
  const filtrados = busqueda
    ? stockActual.filter((r) => r.producto.toLowerCase().includes(busqueda.toLowerCase()))
    : stockActual

  const sinStock = stockActual.filter((r) => r.stock === 0).length

  return (
    <div className="flex h-full gap-6">
      {/* ── Left: movimientos ───────────────────────────────────────── */}
      <div className="min-w-0 flex-1">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-50">Stock · movimientos</h1>
            <p className="mt-0.5 text-xs italic text-zinc-500">ingresos, ventas, ajustes y mermas con trazabilidad</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setModal('ingreso')} size="sm">+ Ingreso</Button>
            <Button onClick={() => setModal('ajuste')} size="sm">+ ajuste</Button>
            <Button onClick={() => setModal('merma')} size="sm">+ merma</Button>
          </div>
        </div>

        {/* Filtros + export */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Suspense fallback={<div className="h-9" />}>
            <StockFilterBar productos={productos} />
          </Suspense>
          <ExportButtons
            rows={buildStockRows(movimientos)}
            filename="movimientos_stock"
            pdfTitle="Movimientos de Stock — Sistema de Ventas"
          />
        </div>

        {/* Tabla */}
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-800">
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-zinc-500">Fecha · Hora</th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-zinc-500">Tipo</th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-zinc-500">Producto / Variante</th>
                <th className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-zinc-500">Cant.</th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-zinc-500">Usuario</th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-zinc-500">Motivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {movimientos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-zinc-600">
                    Sin movimientos registrados
                  </td>
                </tr>
              ) : (
                movimientos.map((m) => {
                  const meta = TIPO_META[m.tipo]
                  const { fecha, hora } = formatFecha(m.created_at)
                  return (
                    <tr key={m.id} className="transition hover:bg-zinc-800/30">
                      <td className="whitespace-nowrap px-4 py-3 text-zinc-400">
                        <span>{fecha}</span>
                        <span className="ml-2 text-zinc-600">{hora}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`flex items-center gap-1.5 ${meta.color}`}>
                          {meta.icon}
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-zinc-100">
                        {m.producto_nombre}
                        {m.variante_nombre && (
                          <span className="ml-1 text-xs text-zinc-500">· {m.variante_nombre}</span>
                        )}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono font-semibold ${m.cantidad > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                      </td>
                      <td className="px-4 py-3 text-zinc-400">{m.usuario_nombre ?? '—'}</td>
                      <td className="px-4 py-3 text-xs italic text-zinc-600">{m.motivo ?? '—'}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Right: stock actual ─────────────────────────────────────── */}
      <div className="flex w-72 shrink-0 flex-col gap-3 pt-18">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-100">Stock actual</h2>
          <StockActualExport productos={productos} />
        </div>

        {/* Buscador */}
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">
            <SearchIcon />
          </span>
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="buscar producto..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-2 pl-8 pr-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
          />
        </div>

        {/* Lista */}
        <div className="flex flex-col gap-1 overflow-y-auto">
          {filtrados.map((r) => (
            <div
              key={r.key}
              className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2.5"
            >
              {r.foto_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={r.foto_url}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-md border border-zinc-700 object-cover"
                />
              ) : (
                <div className="h-9 w-9 shrink-0 rounded-md border border-dashed border-zinc-700 bg-zinc-800" />
              )}
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                {r.producto}
                {r.variante && <span className="ml-1 text-xs text-zinc-500">· {r.variante}</span>}
              </span>
              <span className={`shrink-0 font-mono text-sm font-semibold ${r.stock === 0 ? 'text-orange-400' : 'text-zinc-100'}`}>
                {r.stock}
              </span>
            </div>
          ))}
        </div>

        {/* Warning sin stock */}
        {sinStock > 0 && (
          <p className="mt-1 text-xs text-orange-400">
            ⚠ {sinStock} producto{sinStock !== 1 ? 's' : ''} sin stock
          </p>
        )}
      </div>

      {/* Modal */}
      {modal && (
        <StockModal
          tipo={modal}
          productos={productos}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}

// ── Modal ──────────────────────────────────────────────────────────────────────

function StockModal({
  tipo,
  productos,
  onClose,
}: {
  tipo: TipoManual
  productos: Producto[]
  onClose: () => void
}) {
  const router = useRouter()
  const [productoId, setProductoId] = useState<number | ''>('')
  const [varianteId, setVarianteId] = useState<number | ''>('')
  const [cantStr, setCantStr] = useState('')
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const producto = productoId !== '' ? productos.find((p) => p.id === productoId) : null
  const variantesActivas = producto?.variantes.filter((v) => v.activo) ?? []

  const cantNum = parseFloat(cantStr)
  const cantValida = !isNaN(cantNum) && (tipo === 'ajuste' ? cantNum !== 0 : cantNum > 0)
  const varianteOk = !producto?.tiene_variantes || varianteId !== ''
  const puedeGuardar = productoId !== '' && varianteOk && cantValida && !isPending

  const stockActual =
    producto && !producto.tiene_variantes
      ? (producto.stock ?? 0)
      : varianteId !== ''
      ? variantesActivas.find((v) => v.id === varianteId)?.stock ?? 0
      : null

  function handleSubmit() {
    if (!puedeGuardar) return
    const delta =
      tipo === 'ingreso' ? Math.abs(cantNum) :
      tipo === 'merma'   ? -Math.abs(cantNum) :
      cantNum

    setError(null)
    startTransition(async () => {
      try {
        await registrarMovimiento(
          tipo,
          productoId as number,
          varianteId !== '' ? (varianteId as number) : null,
          delta,
          motivo
        )
        onClose()
        router.refresh()
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  const meta = MODAL_META[tipo]
  const btnColor =
    tipo === 'ingreso' ? 'bg-green-500 hover:bg-green-400 text-zinc-900' :
    tipo === 'merma'   ? 'bg-red-500 hover:bg-red-400 text-white' :
    'bg-orange-400 hover:bg-orange-300 text-zinc-900'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
        <h2 className="mb-1 text-base font-semibold text-zinc-100">{meta.title}</h2>
        <p className="mb-5 text-xs text-zinc-500">{meta.desc}</p>

        <div className="space-y-4">
          {/* Producto */}
          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">Producto</label>
            <select
              value={productoId}
              onChange={(e) => {
                setProductoId(e.target.value === '' ? '' : Number(e.target.value))
                setVarianteId('')
              }}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
            >
              <option value="">Seleccioná un producto…</option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>{p.detalle}</option>
              ))}
            </select>
          </div>

          {/* Variante */}
          {producto?.tiene_variantes && (
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Variante</label>
              <select
                value={varianteId}
                onChange={(e) => setVarianteId(e.target.value === '' ? '' : Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
              >
                <option value="">Seleccioná una variante…</option>
                {variantesActivas.map((v) => (
                  <option key={v.id} value={v.id}>{v.nombre} (stock: {v.stock})</option>
                ))}
              </select>
            </div>
          )}

          {/* Stock actual */}
          {stockActual !== null && (
            <p className="text-xs text-zinc-500">
              Stock actual:{' '}
              <span className={stockActual === 0 ? 'text-orange-400' : 'text-zinc-200'}>
                {stockActual}
              </span>
            </p>
          )}

          {/* Cantidad */}
          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">{meta.cantLabel}</label>
            <input
              type="number"
              step="1"
              min={tipo !== 'ajuste' ? 1 : undefined}
              value={cantStr}
              onChange={(e) => setCantStr(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
            />
            {meta.cantHelp && (
              <p className="mt-1 text-xs text-zinc-600">{meta.cantHelp}</p>
            )}
          </div>

          {/* Motivo */}
          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">
              Motivo <span className="text-zinc-600">(opcional)</span>
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder={meta.placeholder}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={isPending}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={!puedeGuardar}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${btnColor}`}
          >
            {isPending ? 'Registrando…' : 'Registrar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Icons ──────────────────────────────────────────────────────────────────────

function ArrowDown() {
  return <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><polyline points="19 12 12 19 5 12" /></svg>
}
function ArrowUp() {
  return <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" /></svg>
}
function Revert() {
  return <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-4" /></svg>
}
function Equals() {
  return <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><line x1="5" y1="9" x2="19" y2="9" /><line x1="5" y1="15" x2="19" y2="15" /></svg>
}
function Cross() {
  return <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
}
function SearchIcon() {
  return <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
}
