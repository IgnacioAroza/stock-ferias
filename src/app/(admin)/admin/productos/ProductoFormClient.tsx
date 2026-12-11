'use client'

import { useState, useEffect, useTransition, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { createProducto, updateProducto, toggleProductoActivo, actualizarFotoProducto, actualizarFotoVariante, crearVariante, eliminarVariante } from './actions'
import type { ProductoInput } from './actions'
import type { Producto, CategoriaSimple, MovimientoReciente } from './types'
import type { PromoInput } from './actions'
import { createCategoriaInline } from '@/app/(admin)/admin/categorias/actions'
import CategoriaSelect from '@/components/CategoriaSelect'
import RowActions from '@/components/RowActions'
import Button from '@/components/Button'
import { comprimirImagen } from '@/lib/comprimir-imagen'
import { registrarMovimiento } from '@/app/(reportes)/stock/actions'

type PromoLocal = {
  promo_cantidad_minima: string
  promo_tipo: 'descuento_pct' | 'precio_fijo'
  promo_valor: string
  promo_activo: boolean
}

const PROMO_VACIA: PromoLocal = {
  promo_cantidad_minima: '',
  promo_tipo: 'descuento_pct',
  promo_valor: '',
  promo_activo: true,
}

function promoLocal(p: { promo_cantidad_minima: number | null; promo_tipo: 'descuento_pct' | 'precio_fijo' | null; promo_valor: number | null; promo_activo: boolean }): PromoLocal {
  return {
    promo_cantidad_minima: p.promo_cantidad_minima?.toString() ?? '',
    promo_tipo: p.promo_tipo ?? 'descuento_pct',
    promo_valor: p.promo_valor?.toString() ?? '',
    promo_activo: p.promo_activo,
  }
}

function promoInput(p: PromoLocal): PromoInput {
  const cant = parseInt(p.promo_cantidad_minima)
  const valor = parseFloat(p.promo_valor)
  if (p.promo_cantidad_minima === '' || isNaN(cant) || p.promo_valor === '' || isNaN(valor)) {
    return { promo_cantidad_minima: null, promo_tipo: null, promo_valor: null, promo_activo: true }
  }
  return { promo_cantidad_minima: cant, promo_tipo: p.promo_tipo, promo_valor: valor, promo_activo: p.promo_activo }
}

function PromoFields({ value, onChange }: { value: PromoLocal; onChange: (updater: (p: PromoLocal) => PromoLocal) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={LABEL}>cantidad mínima</label>
          <input
            type="number" min={2} step="1" placeholder="ej: 3"
            value={value.promo_cantidad_minima}
            onChange={e => onChange(p => ({ ...p, promo_cantidad_minima: e.target.value }))}
            className={INPUT}
          />
        </div>
        <div>
          <label className={LABEL}>tipo</label>
          <select
            value={value.promo_tipo}
            onChange={e => onChange(p => ({ ...p, promo_tipo: e.target.value as PromoLocal['promo_tipo'] }))}
            className={INPUT}
          >
            <option value="descuento_pct">% de descuento</option>
            <option value="precio_fijo">precio fijo c/u</option>
          </select>
        </div>
      </div>
      <div>
        <label className={LABEL}>{value.promo_tipo === 'descuento_pct' ? 'descuento (%)' : 'precio fijo por unidad ($)'}</label>
        <input
          type="number" min={0} step="0.01" placeholder="0"
          value={value.promo_valor}
          onChange={e => onChange(p => ({ ...p, promo_valor: e.target.value }))}
          className={INPUT}
        />
      </div>
    </div>
  )
}

type VarianteLocal = {
  key: string
  id?: number
  nombre: string
  precio_venta: string
  costo_unitario: string
  stock: string
  activo: boolean
  foto_url: string | null
} & PromoLocal

const INPUT =
  'rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 w-full dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:ring-zinc-700'

const LABEL = 'mb-1 block text-xs text-zinc-500 dark:text-zinc-400'

const MOV_META = {
  ingreso:           { icon: '↑', color: 'text-emerald-500', label: 'ingreso' },
  venta:             { icon: '↓', color: 'text-red-400',     label: 'venta'   },
  cancelacion_venta: { icon: '↺', color: 'text-blue-400',    label: 'reversión' },
  ajuste:            { icon: '≡', color: 'text-zinc-400',    label: 'ajuste'  },
  merma:             { icon: '✕', color: 'text-orange-400',  label: 'merma'   },
} as const

export default function ProductoFormClient({
  producto,
  categorias,
  movimientos,
}: {
  producto: Producto | null
  categorias: CategoriaSimple[]
  movimientos: MovimientoReciente[]
}) {
  const router = useRouter()
  const isEdit = producto !== null

  const [codigo, setCodigo] = useState(producto?.codigo ?? '')
  const [detalle, setDetalle] = useState(producto?.detalle ?? '')
  const [categoriaId, setCategoriaId] = useState(producto?.categoria_id?.toString() ?? '')
  const [unidad, setUnidad] = useState(producto?.unidad ?? 'unidad')
  const [costo, setCosto] = useState(producto?.costo_unitario?.toString() ?? '')
  const [tieneVariantes, setTieneVariantes] = useState(producto?.tiene_variantes ?? false)
  const [precio, setPrecio] = useState(producto?.precio_venta?.toString() ?? '')
  const [stock, setStock] = useState(producto?.stock?.toString() ?? '')
  const [promo, setPromo] = useState<PromoLocal>(producto ? promoLocal(producto) : PROMO_VACIA)
  const [variantes, setVariantes] = useState<VarianteLocal[]>(
    producto?.producto_variantes?.map(v => ({
      key: `v-${v.id}`,
      id: v.id,
      nombre: v.nombre,
      precio_venta: v.precio_venta.toString(),
      costo_unitario: v.costo_unitario?.toString() ?? '',
      stock: v.stock.toString(),
      activo: v.activo,
      foto_url: v.foto_url,
      ...promoLocal(v),
    })) ?? []
  )
  const [activo, setActivo] = useState(producto?.activo ?? true)

  const [error, setError] = useState<string | null>(null)

  // Foto principal: la foto se previsualiza localmente y solo se sube al guardar
  const fotoUrlOriginal = producto?.foto_url ?? null
  const [pendingFoto, setPendingFoto] = useState<{ file: File; preview: string } | null>(null)
  const [deleteFoto, setDeleteFoto] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // displayFoto: lo que se muestra (preview local o URL de DB)
  const displayFoto = deleteFoto ? null : (pendingFoto?.preview ?? fotoUrlOriginal)

  const handleFotoSelect = async (original: File) => {
    if (!original.type.startsWith('image/')) { setError('Solo se permiten imágenes (JPG, PNG, WEBP).'); return }
    if (original.size > 15 * 1024 * 1024) { setError('La imagen no puede superar 15 MB.'); return }
    const file = await comprimirImagen(original)
    setPendingFoto(prev => {
      if (prev) URL.revokeObjectURL(prev.preview)
      return { file, preview: URL.createObjectURL(file) }
    })
    setDeleteFoto(false)
    setError(null)
  }

  const handleFotoDelete = () => {
    if (pendingFoto) {
      URL.revokeObjectURL(pendingFoto.preview)
      setPendingFoto(null)
    } else {
      setDeleteFoto(true)
    }
  }

  // Fotos de variantes: misma lógica deferred, indexadas por `key` local (estable
  // desde antes de que la variante exista en DB) en vez del id.
  const [pendingVarianteFotos, setPendingVarianteFotos] = useState<Record<string, { file: File; preview: string }>>({})
  const [deleteVarianteFotos, setDeleteVarianteFotos] = useState<Set<string>>(new Set())
  const [dragOverVarKey, setDragOverVarKey] = useState<string | null>(null)
  const varianteFileInputRef = useRef<HTMLInputElement>(null)
  const uploadingVarianteRef = useRef<string | null>(null)
  const nextVarianteKeyRef = useRef(0)

  const getDisplayVarianteFoto = (key: string, fotoUrl: string | null): string | null => {
    if (deleteVarianteFotos.has(key)) return null
    return pendingVarianteFotos[key]?.preview ?? fotoUrl
  }

  const handleVarianteFotoSelect = async (original: File, key: string) => {
    if (!original.type.startsWith('image/')) { setError('Solo se permiten imágenes.'); return }
    if (original.size > 15 * 1024 * 1024) { setError('La imagen no puede superar 15 MB.'); return }
    const file = await comprimirImagen(original)
    setPendingVarianteFotos(prev => {
      if (prev[key]) URL.revokeObjectURL(prev[key].preview)
      return { ...prev, [key]: { file, preview: URL.createObjectURL(file) } }
    })
    setDeleteVarianteFotos(prev => (prev.has(key) ? (() => { const next = new Set(prev); next.delete(key); return next })() : prev))
    setError(null)
  }

  const handleVarianteFotoDelete = (key: string) => {
    setPendingVarianteFotos(prev => {
      if (!prev[key]) return prev
      URL.revokeObjectURL(prev[key].preview)
      const next = { ...prev }; delete next[key]; return next
    })
    setDeleteVarianteFotos(prev => new Set(prev).add(key))
  }

  // Pegar imagen (Ctrl+V) con el cursor sobre el recuadro de foto — de producto o de
  // variante — sin necesitar foco previo (que hoy solo se lograba abriendo el explorador).
  const hoverFotoRef = useRef<{ kind: 'producto' } | { kind: 'variante'; key: string } | null>(null)

  useEffect(() => {
    function onDocPaste(e: ClipboardEvent) {
      const target = hoverFotoRef.current
      if (!target) return
      const item = Array.from(e.clipboardData?.items ?? []).find(i => i.type.startsWith('image/'))
      const file = item?.getAsFile()
      if (!file) return
      e.preventDefault()
      if (target.kind === 'producto') handleFotoSelect(file)
      else handleVarianteFotoSelect(file, target.key)
    }
    document.addEventListener('paste', onDocPaste)
    return () => document.removeEventListener('paste', onDocPaste)
  }, [handleFotoSelect, handleVarianteFotoSelect])

  // Categorías: prop del servidor + las creadas inline aún no sincronizadas
  const [localCategorias, setLocalCategorias] = useState<CategoriaSimple[]>([])
  const serverIds = new Set(categorias.map(c => c.id))
  const todasCategorias = [...categorias, ...localCategorias.filter(lc => !serverIds.has(lc.id))]

  // Mini-form nueva categoría
  const [showNuevaCat, setShowNuevaCat] = useState(false)
  const [nuevaCatNombre, setNuevaCatNombre] = useState('')
  const [nuevaCatParentId, setNuevaCatParentId] = useState('')
  const [isCreatingCat, startCreatingCat] = useTransition()
  const [catError, setCatError] = useState<string | null>(null)

  const handleCrearCategoria = () => {
    if (!nuevaCatNombre.trim()) return
    setCatError(null)
    const parentId = nuevaCatParentId ? parseInt(nuevaCatParentId) : null
    const duplicado = todasCategorias.some(
      c => c.nombre.toLowerCase() === nuevaCatNombre.trim().toLowerCase() && c.parent_id === parentId
    )
    if (duplicado) { setCatError('Ya existe una categoría con ese nombre en este nivel.'); return }
    startCreatingCat(async () => {
      try {
        const nueva = await createCategoriaInline({
          nombre: nuevaCatNombre.trim(),
          parent_id: nuevaCatParentId ? parseInt(nuevaCatParentId) : null,
        })
        setLocalCategorias(prev => [...prev, nueva])
        setCategoriaId(nueva.id.toString())
        setNuevaCatNombre('')
        setNuevaCatParentId('')
        setShowNuevaCat(false)
        router.refresh()
      } catch (err) {
        setCatError(err instanceof Error ? err.message : 'Error al crear categoría.')
      }
    })
  }

  const [isPending, startTransition] = useTransition()
  const [isToggling, startToggle] = useTransition()

  const margen = useMemo(() => {
    if (tieneVariantes) return null
    const c = parseFloat(costo)
    const p = parseFloat(precio)
    if (c > 0 && p >= 0 && !isNaN(c) && !isNaN(p)) return ((p - c) / c * 100).toFixed(1)
    return null
  }, [costo, precio, tieneVariantes])

  const addVariante = () =>
    setVariantes(v => [...v, { key: `n-${nextVarianteKeyRef.current++}`, nombre: '', precio_venta: '', costo_unitario: '', stock: '0', activo: true, foto_url: null, ...PROMO_VACIA }])

  const updateVarianteField = (i: number, field: keyof VarianteLocal, value: string | boolean) =>
    setVariantes(v => v.map((item, idx) => (idx === i ? { ...item, [field]: value } : item)))

  const removeVariante = (i: number) =>
    setVariantes(v => v.filter((_, idx) => idx !== i))

  const [varianteError, setVarianteError] = useState<string | null>(null)
  const [isDeletingVariante, startDeleteVariante] = useTransition()
  const [isCreatingVariante, startCreateVariante] = useTransition()

  useEffect(() => {
    if (!varianteError) return
    const t = setTimeout(() => setVarianteError(null), 5000)
    return () => clearTimeout(t)
  }, [varianteError])

  const handleGuardarVarianteNueva = (i: number) => {
    if (!isEdit || !producto) return
    const v = variantes[i]
    if (!v.nombre.trim()) { setVarianteError('El nombre de la variante es requerido.'); return }
    const precioNum = parseFloat(v.precio_venta)
    if (v.precio_venta === '' || isNaN(precioNum) || precioNum < 0) {
      setVarianteError('El precio de la variante es requerido.')
      return
    }
    setVarianteError(null)
    startCreateVariante(async () => {
      try {
        const nueva = await crearVariante(producto.id, {
          nombre: v.nombre,
          precio_venta: precioNum,
          costo_unitario: v.costo_unitario !== '' ? parseFloat(v.costo_unitario) : null,
          stock: parseInt(v.stock) || 0,
        })
        setVariantes(prev => prev.map((item, idx) => (idx === i ? { ...item, id: nueva.id } : item)))
      } catch (err) {
        setVarianteError(err instanceof Error ? err.message : 'Error al guardar la variante.')
      }
    })
  }

  const handleEliminarVariante = (v: VarianteLocal, i: number) => {
    if (!v.id) { removeVariante(i); return }
    setVarianteError(null)
    startDeleteVariante(async () => {
      try {
        await eliminarVariante(v.id!)
        removeVariante(i)
      } catch (err) {
        setVarianteError(err instanceof Error ? err.message : 'Error al eliminar la variante.')
      }
    })
  }

  const handleToggleActivo = () => {
    if (!isEdit || !producto) return
    const nuevo = !activo
    setActivo(nuevo)
    startToggle(async () => {
      try {
        await toggleProductoActivo(producto.id, nuevo)
      } catch {
        setActivo(!nuevo)
      }
    })
  }

  const handleGuardar = () => {
    setError(null)
    startTransition(async () => {
      try {
        const supabase = createClient()

        const data: ProductoInput = {
          codigo,
          detalle,
          categoria_id: categoriaId ? parseInt(categoriaId) : null,
          unidad,
          costo_unitario: tieneVariantes ? 0 : parseFloat(costo) || 0,
          tiene_variantes: tieneVariantes,
          precio_venta: tieneVariantes ? null : (precio ? parseFloat(precio) : null),
          stock: tieneVariantes ? null : (stock !== '' ? parseInt(stock) : null),
          ...promoInput(promo),
          variantes: variantes.map(v => ({
            id: v.id,
            nombre: v.nombre,
            precio_venta: parseFloat(v.precio_venta) || 0,
            costo_unitario: v.costo_unitario !== '' ? parseFloat(v.costo_unitario) : null,
            stock: parseInt(v.stock) || 0,
            activo: v.activo,
            ...promoInput(v),
          })),
        }

        // key local de cada variante → id real en DB, recién disponible después de
        // crear/actualizar el producto (las variantes nuevas no tenían id hasta ahora).
        let varianteIdPorKey: Record<string, number> = {}

        if (isEdit) {
          const { varianteIds } = await updateProducto(producto.id, data)
          varianteIdPorKey = Object.fromEntries(variantes.map((v, i) => [v.key, v.id ?? varianteIds[i]]))

          // Foto principal: subir si hay pendiente, o borrar si se marcó para eliminar
          if (pendingFoto) {
            const ext = pendingFoto.file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
            const path = `${producto.id}/${Date.now()}.${ext}`
            const { error: upErr } = await supabase.storage.from('productos').upload(path, pendingFoto.file, { cacheControl: '3600' })
            if (upErr) throw new Error(upErr.message)
            const { data: { publicUrl } } = supabase.storage.from('productos').getPublicUrl(path)
            await actualizarFotoProducto(producto.id, publicUrl)
          } else if (deleteFoto) {
            await actualizarFotoProducto(producto.id, null)
          }
        } else {
          const { id: nuevoId, varianteIds } = await createProducto(data)
          varianteIdPorKey = Object.fromEntries(variantes.map((v, i) => [v.key, varianteIds[i]]))

          if (pendingFoto) {
            const ext = pendingFoto.file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
            const path = `${nuevoId}/${Date.now()}.${ext}`
            const { error: upErr } = await supabase.storage.from('productos').upload(path, pendingFoto.file, { cacheControl: '3600' })
            if (upErr) throw new Error(upErr.message)
            const { data: { publicUrl } } = supabase.storage.from('productos').getPublicUrl(path)
            await actualizarFotoProducto(nuevoId, publicUrl)
          }
        }

        // Fotos de variantes: subir pendientes y eliminar marcadas (en ambos flujos —
        // ahora las variantes nuevas ya tienen id real recién creado más arriba)
        for (const [key, pending] of Object.entries(pendingVarianteFotos)) {
          const varId = varianteIdPorKey[key]
          if (!varId) continue
          const ext = pending.file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
          const path = `variantes/${varId}/${Date.now()}.${ext}`
          const { error: upErr } = await supabase.storage.from('productos').upload(path, pending.file, { cacheControl: '3600' })
          if (upErr) throw new Error(upErr.message)
          const { data: { publicUrl } } = supabase.storage.from('productos').getPublicUrl(path)
          await actualizarFotoVariante(varId, publicUrl)
        }
        for (const key of deleteVarianteFotos) {
          const varId = varianteIdPorKey[key]
          if (varId) await actualizarFotoVariante(varId, null)
        }

        router.push('/admin/productos')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al guardar.')
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
            Producto · {isEdit ? 'editar' : 'nuevo'}
          </h1>
          {isEdit && (
            <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
              {producto.codigo} · {producto.detalle}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/productos"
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

      {/* Body */}
      <div className="flex gap-6">
        {/* Left — form */}
        <div className="flex min-w-0 flex-1 flex-col gap-4">

          {/* Información básica */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
            <p className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-50">Información básica</p>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-[160px_1fr] gap-3">
                <div>
                  <label className={LABEL}>código</label>
                  <input
                    value={codigo}
                    onChange={e => setCodigo(e.target.value.toUpperCase())}
                    required maxLength={20} placeholder="ej: CUA-A4-001"
                    className={INPUT + ' font-mono'}
                  />
                </div>
                <div>
                  <label className={LABEL}>nombre</label>
                  <input
                    value={detalle}
                    onChange={e => setDetalle(e.target.value)}
                    required maxLength={80} placeholder="ej: Cuaderno tapa dura A4"
                    className={INPUT}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={LABEL}>categoría</label>
                  <div className="flex gap-2">
                    <CategoriaSelect
                      categorias={todasCategorias}
                      value={categoriaId}
                      onChange={setCategoriaId}
                      categoriaActualId={producto?.categoria_id ?? null}
                      categoriaActualNombre={producto?.categorias?.nombre ?? null}
                      className={`${INPUT} min-w-0 flex-1`}
                    />
                    <Button
                      type="button"
                      variant={showNuevaCat ? 'secondary' : 'primary'}
                      onClick={() => { setShowNuevaCat(v => !v); setCatError(null) }}
                    >
                      {showNuevaCat ? 'cancelar' : '+ nueva'}
                    </Button>
                  </div>

                  {/* Mini-form nueva categoría */}
                  {showNuevaCat && (
                    <div className="mt-2 rounded-lg border border-dashed border-orange-400/40 bg-orange-400/5 p-3">
                      <p className="mb-2 text-[11px] font-medium text-orange-400">Nueva categoría</p>
                      <div className="flex flex-col gap-2">
                        <input
                          value={nuevaCatNombre}
                          onChange={e => setNuevaCatNombre(e.target.value)}
                          placeholder="Nombre *"
                          maxLength={60}
                          autoFocus
                          className={INPUT}
                          onKeyDown={e => e.key === 'Enter' && handleCrearCategoria()}
                        />
                        <CategoriaSelect
                          categorias={todasCategorias}
                          value={nuevaCatParentId}
                          onChange={setNuevaCatParentId}
                          placeholder="Categoría raíz"
                          className={INPUT}
                        />
                        {catError && (
                          <p className="text-xs text-red-400">{catError}</p>
                        )}
                        <Button
                          onClick={handleCrearCategoria}
                          disabled={isCreatingCat || !nuevaCatNombre.trim()}
                          size="sm"
                        >
                          {isCreatingCat ? 'Creando...' : 'Crear categoría'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className={LABEL}>unidad de medida</label>
                  <input list="unidades-list" value={unidad} onChange={e => setUnidad(e.target.value)} required maxLength={20} className={INPUT} />
                  <datalist id="unidades-list">
                    <option value="unidad" /><option value="paquete" /><option value="caja" />
                    <option value="resma" /><option value="docena" /><option value="par" />
                  </datalist>
                </div>
                <div>
                  <label className={LABEL}>cód. de barras</label>
                  <input disabled placeholder="(futuro)" className={INPUT + ' cursor-not-allowed opacity-40'} />
                </div>
              </div>
            </div>
          </div>

          {/* Toggle variantes (solo nuevo) */}
          {!isEdit && (
            <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-700 dark:bg-zinc-900">
              <input
                id="tiene-variantes"
                type="checkbox"
                checked={tieneVariantes}
                onChange={e => {
                  setTieneVariantes(e.target.checked)
                  if (e.target.checked) { setPrecio(''); setStock('') }
                }}
                className="h-4 w-4 accent-orange-400"
              />
              <label htmlFor="tiene-variantes" className="cursor-pointer text-sm text-zinc-700 dark:text-zinc-300">
                Tiene variantes (tipos de tapa, tamaño, color…)
              </label>
            </div>
          )}

          {/* Precio + Costo + Stock (sin variantes) */}
          {!tieneVariantes && (
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className={LABEL}>costo unitario</label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">$</span>
                    <input type="number" value={costo} onChange={e => setCosto(e.target.value)} min={0} step="0.01" placeholder="0,00" className={INPUT + ' pl-7'} />
                  </div>
                </div>
                <div>
                  <label className={LABEL}>precio de venta</label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">$</span>
                    <input type="number" value={precio} onChange={e => setPrecio(e.target.value)} min={0} step="0.01" placeholder="0,00" className={INPUT + ' pl-7'} />
                  </div>
                  {margen !== null && (
                    <p className={`mt-1 text-xs ${parseFloat(margen) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
                      Margen: {margen}%
                    </p>
                  )}
                </div>
                <div>
                  <label className={LABEL}>{isEdit ? 'stock actual' : 'stock inicial'}</label>
                  <input
                    type="number" value={stock}
                    onChange={e => setStock(e.target.value)}
                    min={0} step="1" placeholder="0"
                    disabled={isEdit}
                    className={INPUT + (isEdit ? ' cursor-not-allowed opacity-50' : '')}
                  />
                  {isEdit && producto && (
                    <StockAdjuster
                      productoId={producto.id}
                      varianteId={null}
                      onApplied={delta => setStock(s => ((parseInt(s) || 0) + delta).toString())}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Variantes */}
          {tieneVariantes && (
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Variantes ({variantes.filter(v => v.activo).length})
                </p>
                <Button onClick={addVariante} size="sm">+ agregar variante</Button>
              </div>

              {varianteError && (
                <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
                  {varianteError}
                </p>
              )}

              {/* Input oculto compartido para fotos de variantes */}
              <input
                ref={varianteFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0]
                  const key = uploadingVarianteRef.current
                  if (file && key) handleVarianteFotoSelect(file, key)
                  e.target.value = ''
                  uploadingVarianteRef.current = null
                }}
              />

              {variantes.length === 0 ? (
                <p className="text-xs text-zinc-400 dark:text-zinc-500">Agregá al menos una variante.</p>
              ) : (
                <div>
                  <div className="mb-2 grid grid-cols-[48px_minmax(200px,2fr)_88px_88px_56px_64px_40px_92px_64px] gap-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    <span>FOTO</span>
                    <span>NOMBRE VARIANTE</span>
                    <span className="text-right">COSTO</span>
                    <span className="text-right">PRECIO</span>
                    <span className="text-right">MARGEN</span>
                    <span className="text-right">STOCK</span>
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
                    {variantes.map((v, i) => {
                      const c = parseFloat(v.costo_unitario)
                      const p2 = parseFloat(v.precio_venta)
                      const margenV =
                        v.costo_unitario !== '' && v.precio_venta !== '' && c > 0 && !isNaN(p2)
                          ? ((p2 - c) / c * 100).toFixed(1)
                          : null
                      const displayVarianteFoto = getDisplayVarianteFoto(v.key, v.foto_url)
                      return (
                        <div
                          key={v.key}
                          className={`grid grid-cols-[48px_minmax(200px,2fr)_88px_88px_56px_64px_40px_92px_64px] items-center gap-2 py-2.5 ${!v.activo ? 'opacity-40' : ''}`}
                        >
                          {/* Foto variante — subir, arrastrar o pegar (Ctrl+V con el cursor encima); no requiere que la variante ya esté guardada */}
                          <div
                            className="group relative flex h-12 w-12 shrink-0"
                            onMouseEnter={() => { hoverFotoRef.current = { kind: 'variante', key: v.key } }}
                            onMouseLeave={() => { if (hoverFotoRef.current?.kind === 'variante' && hoverFotoRef.current.key === v.key) hoverFotoRef.current = null }}
                            onDragOver={e => { e.preventDefault(); setDragOverVarKey(v.key) }}
                            onDragLeave={() => setDragOverVarKey(prev => (prev === v.key ? null : prev))}
                            onDrop={e => {
                              e.preventDefault()
                              setDragOverVarKey(prev => (prev === v.key ? null : prev))
                              const file = e.dataTransfer.files[0]
                              if (file) handleVarianteFotoSelect(file, v.key)
                            }}
                          >
                            <button
                              type="button"
                              title="Subir / arrastrar / pegar foto"
                              onClick={() => {
                                uploadingVarianteRef.current = v.key
                                varianteFileInputRef.current?.click()
                              }}
                              className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded border border-dashed transition ${
                                dragOverVarKey === v.key
                                  ? 'border-orange-400 bg-orange-400/10'
                                  : 'border-zinc-300 bg-zinc-50 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800'
                              }`}
                            >
                              {displayVarianteFoto ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={displayVarianteFoto} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <svg className="h-4 w-4 text-zinc-300 dark:text-zinc-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                  <rect x="3" y="3" width="18" height="18" rx="2" /><polyline points="21 15 16 10 5 21" />
                                </svg>
                              )}
                            </button>
                            {displayVarianteFoto && (
                              <button
                                type="button"
                                title="Eliminar foto"
                                onClick={() => handleVarianteFotoDelete(v.key)}
                                className="absolute -right-1 -top-1 hidden h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] text-white group-hover:flex"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                          <input
                            value={v.nombre}
                            onChange={e => updateVarianteField(i, 'nombre', e.target.value)}
                            placeholder="ej: Tapa Dura"
                            required={v.activo} maxLength={60}
                            className="w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-500"
                          />
                          <div className="relative">
                            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-zinc-400">$</span>
                            <input
                              type="number" value={v.costo_unitario}
                              onChange={e => updateVarianteField(i, 'costo_unitario', e.target.value)}
                              min={0} step="0.01" placeholder="0"
                              className="w-full rounded border border-zinc-200 bg-white py-1.5 pl-5 pr-2 text-right text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-500"
                            />
                          </div>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-zinc-400">$</span>
                            <input
                              type="number" value={v.precio_venta}
                              onChange={e => updateVarianteField(i, 'precio_venta', e.target.value)}
                              min={0} step="0.01" required={v.activo} placeholder="0"
                              className="w-full rounded border border-zinc-200 bg-white py-1.5 pl-5 pr-2 text-right text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-500"
                            />
                          </div>
                          <div className="text-right text-xs">
                            {margenV !== null ? (
                              <span className={parseFloat(margenV) >= 0 ? 'text-emerald-500 dark:text-emerald-400' : 'text-red-400'}>
                                +{margenV}%
                              </span>
                            ) : (
                              <span className="text-zinc-300 dark:text-zinc-600">—</span>
                            )}
                          </div>
                          <input
                            type="number" value={v.stock}
                            onChange={e => updateVarianteField(i, 'stock', e.target.value)}
                            min={0} step="1" required={v.activo} placeholder="0"
                            disabled={isEdit}
                            className={`w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-right text-sm text-zinc-900 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 ${isEdit ? 'cursor-not-allowed opacity-50' : ''}`}
                          />
                          <div className="relative flex justify-center">
                            <VariantePromoButton
                              value={v}
                              onChange={updater => setVariantes(prev => prev.map((item, idx) => (idx === i ? { ...item, ...updater(item) } : item)))}
                            />
                          </div>
                          <div className="relative flex justify-center">
                            {isEdit && v.id && (
                              <StockAdjuster
                                productoId={producto!.id}
                                varianteId={v.id}
                                label="Ajustar"
                                compact
                                onApplied={delta => updateVarianteField(i, 'stock', ((parseInt(v.stock) || 0) + delta).toString())}
                              />
                            )}
                          </div>
                          <div className="flex justify-end">
                            {v.id ? (
                              <RowActions
                                activo={v.activo}
                                onToggleActivo={() => updateVarianteField(i, 'activo', !v.activo)}
                                onDelete={() => handleEliminarVariante(v, i)}
                                deleteConfirmMessage={`¿Eliminar la variante "${v.nombre || 'sin nombre'}" definitivamente? Esta acción no se puede deshacer. Si tiene ventas o movimientos de stock registrados, se va a rechazar y hay que desactivarla en su lugar.`}
                                isPending={isDeletingVariante}
                              />
                            ) : (
                              <div className="flex items-center gap-0.5">
                                {isEdit && producto && (
                                  <button
                                    type="button"
                                    title="Guardar variante"
                                    onClick={() => handleGuardarVarianteNueva(i)}
                                    disabled={isCreatingVariante}
                                    className="flex h-6 w-6 items-center justify-center rounded text-xs text-emerald-500 transition hover:bg-emerald-50 disabled:opacity-30 dark:hover:bg-emerald-950/30"
                                  >
                                    ✓
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="Quitar"
                                  onClick={() => removeVariante(i)}
                                  disabled={isCreatingVariante}
                                  className="flex h-6 w-6 items-center justify-center rounded text-xs text-zinc-400 transition hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                                >
                                  ✕
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Promo por cantidad (a nivel producto) */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Promo por cantidad</p>
              <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <input
                  type="checkbox"
                  checked={promo.promo_activo}
                  onChange={e => setPromo(p => ({ ...p, promo_activo: e.target.checked }))}
                  className="h-3.5 w-3.5 accent-orange-400"
                />
                activa
              </label>
            </div>
            {tieneVariantes && (
              <p className="mb-3 text-xs text-zinc-400 dark:text-zinc-500">
                Suma la cantidad de todas las variantes de este producto en el carrito (ej: 3 lapiceras de cualquier color).
                Si una variante puntual tiene su propia promo (🏷️ en su fila), esa gana sobre esta.
              </p>
            )}
            <PromoFields value={promo} onChange={setPromo} />
          </div>
        </div>

        {/* Right sidebar */}
        <div className="flex w-64 shrink-0 flex-col gap-4">

          {/* Foto principal */}
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
            <p className="mb-3 text-sm font-medium text-zinc-900 dark:text-zinc-50">Foto principal</p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0]
                if (file) handleFotoSelect(file)
                e.target.value = ''
              }}
            />
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}
              onMouseEnter={() => { hoverFotoRef.current = { kind: 'producto' } }}
              onMouseLeave={() => { if (hoverFotoRef.current?.kind === 'producto') hoverFotoRef.current = null }}
              onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={e => {
                e.preventDefault()
                setIsDragging(false)
                const file = e.dataTransfer.files[0]
                if (file) handleFotoSelect(file)
              }}
              className={`relative flex aspect-square w-full cursor-pointer items-center justify-center rounded-lg border border-dashed transition
                ${isDragging
                  ? 'border-orange-400 bg-orange-400/5'
                  : 'border-zinc-300 bg-zinc-50 hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:border-zinc-500 dark:hover:bg-zinc-700'
                }`}
            >
              {displayFoto ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={displayFoto} alt="" className="h-full w-full rounded-lg object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/0 opacity-0 transition hover:bg-black/30 hover:opacity-100">
                    <p className="text-xs font-medium text-white">Cambiar foto</p>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 text-center">
                  <svg className="h-8 w-8 text-zinc-300 dark:text-zinc-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  <p className="text-[11px] font-medium tracking-wider text-zinc-400 dark:text-zinc-500">
                    DROP / PEGAR / SUBIR
                  </p>
                </div>
              )}
            </div>
            {displayFoto && (
              <button
                type="button"
                onClick={e => { e.stopPropagation(); handleFotoDelete() }}
                className="mt-2 w-full rounded-lg border border-zinc-200 py-1.5 text-xs text-red-400 transition hover:border-red-200 hover:bg-red-50 dark:border-zinc-700 dark:hover:border-red-900 dark:hover:bg-red-950/30"
              >
                Eliminar foto
              </button>
            )}
            {pendingFoto && (
              <p className="mt-1 text-center text-[10px] text-orange-400">
                Foto pendiente — se sube al guardar
              </p>
            )}
          </div>

          {/* Estado (solo edición) */}
          {isEdit && (
            <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
              <p className="mb-3 text-sm font-medium text-zinc-900 dark:text-zinc-50">Estado</p>
              <button
                onClick={handleToggleActivo}
                disabled={isToggling}
                className="flex w-full items-center gap-3 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2.5 text-left transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-800/50 dark:hover:bg-zinc-800"
              >
                <div className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${activo ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}>
                  <div className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${activo ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </div>
                <div>
                  <p className={`text-xs font-medium ${activo ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}`}>
                    {activo ? 'activo · aparece en el punto de venta' : 'inactivo · no aparece en el PdV'}
                  </p>
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-500">desactivar no borra: queda en historial</p>
                </div>
              </button>
            </div>
          )}

          {/* Movimientos recientes (solo edición) */}
          {isEdit && movimientos.length > 0 && (
            <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
              <p className="mb-3 text-sm font-medium text-zinc-900 dark:text-zinc-50">Movimientos recientes</p>
              <div className="flex flex-col gap-2">
                {movimientos.map(m => {
                  const meta = MOV_META[m.tipo]
                  const signo = m.cantidad > 0 ? '+' : ''
                  const fecha = new Date(m.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })
                  return (
                    <p key={m.id} className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className={`shrink-0 font-medium ${meta.color}`}>{meta.icon}</span>
                      <span>
                        {signo}{m.cantidad} {meta.label}
                        {m.variante_nombre ? ` · ${m.variante_nombre}` : ''}
                        {m.motivo ? ` ${m.motivo}` : ''} {fecha}
                      </span>
                    </p>
                  )
                })}
              </div>
              <Link href="/stock" className="mt-3 block text-xs font-medium text-orange-400 hover:text-orange-300 dark:hover:text-orange-500">
                ver historial completo →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function VariantePromoButton({
  value,
  onChange,
}: {
  value: PromoLocal
  onChange: (updater: (p: PromoLocal) => PromoLocal) => void
}) {
  const [open, setOpen] = useState(false)
  const configurada = value.promo_cantidad_minima !== ''

  return (
    <>
      <button
        type="button"
        title="Promo por cantidad"
        onClick={() => setOpen(v => !v)}
        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs transition ${
          configurada && value.promo_activo
            ? 'bg-orange-400 text-zinc-900 hover:bg-orange-300'
            : configurada
            ? 'bg-zinc-300 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600'
            : 'bg-zinc-100 text-zinc-400 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-700'
        }`}
      >
        🏷️
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-56 rounded-lg border border-dashed border-orange-400/40 bg-white p-2.5 shadow-xl dark:bg-zinc-900">
          <PromoFields value={value} onChange={onChange} />
          <label className="mt-2 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <input
              type="checkbox"
              checked={value.promo_activo}
              onChange={e => { const checked = e.target.checked; onChange(p => ({ ...p, promo_activo: checked })) }}
              className="h-3.5 w-3.5 accent-orange-400"
            />
            promo activa
          </label>
          <div className="mt-2 flex gap-2">
            {configurada && (
              <button
                type="button"
                onClick={() => onChange(() => PROMO_VACIA)}
                className="flex-1 rounded border border-zinc-300 py-1 text-xs text-zinc-500 transition hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                Quitar
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded bg-orange-400 py-1 text-xs font-medium text-black transition hover:bg-orange-300"
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function StockAdjuster({
  productoId,
  varianteId,
  onApplied,
  label = 'Ajustar stock',
  compact = false,
}: {
  productoId: number
  varianteId: number | null
  onApplied: (delta: number) => void
  label?: string
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [tipo, setTipo] = useState<'ingreso' | 'ajuste' | 'merma'>('ingreso')
  const [cantidad, setCantidad] = useState('')
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleSubmit = () => {
    const n = parseInt(cantidad)
    if (isNaN(n) || n === 0) { setError('Ingresá una cantidad.'); return }
    setError(null)
    const delta = tipo === 'ingreso' ? Math.abs(n) : tipo === 'merma' ? -Math.abs(n) : n
    startTransition(async () => {
      try {
        await registrarMovimiento(tipo, productoId, varianteId, delta, motivo)
        onApplied(delta)
        setOpen(false)
        setCantidad('')
        setMotivo('')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al registrar el movimiento.')
      }
    })
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-full bg-orange-400 font-medium text-zinc-900 transition hover:bg-orange-300 ${compact ? 'h-7 px-2.5 text-[11px]' : 'mt-1 h-7 px-3 text-xs'}`}
      >
        <span aria-hidden>±</span>
        {label}
      </button>
    )
  }

  return (
    <div className={`mt-2 flex flex-col gap-2 rounded-lg border border-dashed border-orange-400/40 bg-white p-2.5 dark:bg-zinc-900 ${compact ? 'absolute z-20 w-56 shadow-xl' : ''}`}>
      <div className="flex gap-2">
        <select
          value={tipo}
          onChange={e => setTipo(e.target.value as typeof tipo)}
          className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 outline-none dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
        >
          <option value="ingreso">Ingreso</option>
          <option value="ajuste">Ajuste</option>
          <option value="merma">Merma</option>
        </select>
        <input
          type="number"
          value={cantidad}
          onChange={e => setCantidad(e.target.value)}
          placeholder={tipo === 'ajuste' ? '± cantidad' : 'cantidad'}
          className="w-24 rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 outline-none dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
        />
      </div>
      <input
        value={motivo}
        onChange={e => setMotivo(e.target.value)}
        placeholder="motivo (opcional)"
        className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 outline-none dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
      />
      {error && <p className="text-[11px] text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={isPending}
          className="flex-1 rounded border border-zinc-300 py-1 text-xs text-zinc-500 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isPending}
          className="flex-1 rounded bg-orange-400 py-1 text-xs font-medium text-black transition hover:bg-orange-300 disabled:opacity-50"
        >
          {isPending ? '...' : 'Aplicar'}
        </button>
      </div>
    </div>
  )
}
