'use client'

import { useEffect, useRef, useState, useTransition, useMemo } from 'react'
import { logout } from '@/app/login/actions'
import { crearPedido } from './actions'
import { createClient } from '@/lib/supabase/client'
import { precioConPromo } from '@/lib/promo'
import { montoDescuento } from '@/lib/descuentos'
import type { Categoria, Producto, Variante, CartItem, Combo, Descuento, DescuentoCartItem } from './types'
import CategoryPills from './CategoryPills'
import ProductCard from './ProductCard'
import ComboCard from './ComboCard'
import DescuentoCard from './DescuentoCard'
import CartPill from './CartPill'
import CartView from './CartView'
import VarianteModal from './VarianteModal'
import Toast from './Toast'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Precio de un ítem del carrito: prioriza su propia promo (mira solo la cantidad de
 * ese ítem); si no aplica, recurre a la promo del producto (suma la cantidad de todas
 * las variantes de ese producto en el carrito) — así "3 lapiceras de cualquier color"
 * también dispara la promo. El precio editado a mano nunca se recalcula.
 */
function precioCartItem(item: CartItem, cart: CartItem[]): number {
  if (item.precio_manual) return item.precio_aplicado

  const precioPropio = precioConPromo(item.precio_lista, item, item.cantidad)
  if (precioPropio !== item.precio_lista) return precioPropio

  const cantidadProducto = cart
    .filter(i => i.producto_id === item.producto_id)
    .reduce((sum, i) => sum + i.cantidad, 0)
  return precioConPromo(item.precio_lista, {
    promo_cantidad_minima: item.producto_promo_cantidad_minima,
    promo_tipo: item.producto_promo_tipo,
    promo_valor: item.producto_promo_valor,
    promo_activo: item.producto_promo_activo,
  }, cantidadProducto)
}

function recalcularCarrito(cart: CartItem[]): CartItem[] {
  return cart.map(item => ({ ...item, precio_aplicado: precioCartItem(item, cart) }))
}

function getDescendantIds(catId: number, categorias: Categoria[]): Set<number> {
  const result = new Set<number>([catId])
  const queue = [catId]
  while (queue.length > 0) {
    const current = queue.shift()!
    for (const cat of categorias) {
      if (cat.parent_id === current) { result.add(cat.id); queue.push(cat.id) }
    }
  }
  return result
}

function Clock() {
  const [time, setTime] = useState(() =>
    new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  )
  useEffect(() => {
    const id = setInterval(() => {
      setTime(new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }))
    }, 10_000)
    return () => clearInterval(id)
  }, [])
  return <span className="text-xs text-zinc-500">{time}</span>
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function PdV({
  vendedorNombre,
  categorias,
  productos: productosIniciales,
  combos,
  descuentos,
  pedidosHoy,
  ultimaOrdenInicial,
}: {
  vendedorNombre: string
  categorias: Categoria[]
  productos: Producto[]
  combos: Combo[]
  descuentos: Descuento[]
  pedidosHoy: number
  ultimaOrdenInicial: number | null
}) {
  const [productos, setProductos] = useState<Producto[]>(productosIniciales)
  const [selectedCatId, setSelectedCatId] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [descuentosCarrito, setDescuentosCarrito] = useState<DescuentoCartItem[]>([])
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 2000)
    return () => clearTimeout(t)
  }, [aviso])
  const [cartOpen, setCartOpen] = useState(false)
  const [notas, setNotas] = useState('')
  const [varianteSelector, setVarianteSelector] = useState<Producto | null>(null)
  const [varianteSeleccionada, setVarianteSeleccionada] = useState<Variante | null>(null)
  const [cantidadSelector, setCantidadSelector] = useState(1)
  const [ordenNumero, setOrdenNumero] = useState<number | null>(null)
  const [ultimaOrden, setUltimaOrden] = useState<number | null>(ultimaOrdenInicial)
  const [ordenarPorCodigo, setOrdenarPorCodigo] = useState(false)
  const [modoNumerico, setModoNumerico] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // ── Realtime stock ──────────────────────────────────────────────────────────

  useEffect(() => {
    const supabase = createClient()
    let cancelled = false

    const setup = async () => {
      await supabase.auth.getSession()
      if (cancelled) return

      const channel = supabase
        .channel('pdv-stock')
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'productos' },
          (payload) => {
            const updated = payload.new as { id: number; stock: number | null }
            // Actualiza el producto en la lista
            setProductos(prev => prev.map(p =>
              p.id === updated.id ? { ...p, stock: updated.stock } : p
            ))
            // Sincroniza el stock en el carrito (sin tocar la cantidad)
            setCart(prev => prev.map(i =>
              i.producto_id === updated.id && i.variante_id === null
                ? { ...i, stock: updated.stock }
                : i
            ))
            // Sincroniza el modal de variante si está abierto para ese producto
            setVarianteSelector(prev =>
              prev?.id === updated.id ? { ...prev, stock: updated.stock } : prev
            )
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'producto_variantes' },
          (payload) => {
            const updated = payload.new as { id: number; stock: number; producto_id: number }
            // Actualiza la variante dentro del producto
            setProductos(prev => prev.map(p =>
              p.id === updated.producto_id
                ? {
                    ...p,
                    producto_variantes: p.producto_variantes.map(v =>
                      v.id === updated.id ? { ...v, stock: updated.stock } : v
                    ),
                  }
                : p
            ))
            // Sincroniza el stock en el carrito para ítems de esa variante
            setCart(prev => prev.map(i =>
              i.variante_id === updated.id
                ? { ...i, stock: updated.stock }
                : i
            ))
            // Sincroniza el modal si la variante seleccionada es esa
            setVarianteSeleccionada(prev =>
              prev?.id === updated.id ? { ...prev, stock: updated.stock } : prev
            )
            // Actualiza la lista de variantes del modal si está abierto
            setVarianteSelector(prev =>
              prev?.id === updated.producto_id
                ? {
                    ...prev,
                    producto_variantes: prev.producto_variantes.map(v =>
                      v.id === updated.id ? { ...v, stock: updated.stock } : v
                    ),
                  }
                : prev
            )
          }
        )
        .subscribe()

      return channel
    }

    let channelRef: Awaited<ReturnType<typeof setup>> | undefined
    setup().then(ch => { channelRef = ch })

    return () => {
      cancelled = true
      if (channelRef) supabase.removeChannel(channelRef)
    }
  }, [])

  // ────────────────────────────────────────────────────────────────────────────

  const showSearch = searchQuery.trim().length >= 2
  const subtotalProductos = cart.reduce((sum, i) => sum + i.precio_aplicado * i.cantidad, 0)
  const subtotalDescuentos = descuentosCarrito.reduce((sum, d) => sum + d.monto_unitario * d.cantidad, 0)
  const subtotal = Math.max(0, subtotalProductos - subtotalDescuentos)
  const totalItems = cart.reduce((sum, i) => sum + i.cantidad, 0)

  // Descuentos que matchean la búsqueda (aparecen junto a los productos)
  const descuentosFiltrados = useMemo(() => {
    if (!showSearch) return []
    const q = searchQuery.toLowerCase()
    return descuentos.filter(d => d.nombre.toLowerCase().includes(q) || d.codigo.toLowerCase().includes(q))
  }, [descuentos, searchQuery, showSearch])

  // Filtro por pill o búsqueda
  const productosFiltrados = useMemo(() => {
    let lista: Producto[]
    if (showSearch) {
      const q = searchQuery.toLowerCase()
      lista = productos.filter(p =>
        p.detalle.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q)
      )
    } else if (selectedCatId !== null) {
      const ids = getDescendantIds(selectedCatId, categorias)
      lista = productos.filter(p => p.categoria_id !== null && ids.has(p.categoria_id))
    } else {
      lista = productos
    }
    if (ordenarPorCodigo) {
      lista = [...lista].sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }))
    }
    return lista
  }, [productos, categorias, selectedCatId, searchQuery, showSearch, ordenarPorCodigo])

  // ── Cart operations ─────────────────────────────────────────────────────────

  function addToCart(producto: Producto, variante: Variante | null, qty: number) {
    const key = `${producto.id}-${variante?.id ?? 'base'}`
    const promoSource = variante ?? producto
    const precio = variante?.precio_venta ?? producto.precio_venta!
    const stock = variante?.stock ?? producto.stock ?? null
    setCart(prev => {
      const existing = prev.find(i => i.key === key)
      const next = existing
        ? prev.map(i => i.key === key ? { ...i, cantidad: i.cantidad + qty } : i)
        : [...prev, {
            key,
            producto_id: producto.id,
            variante_id: variante?.id ?? null,
            codigo: producto.codigo,
            detalle: `${producto.detalle}${variante ? ` — ${variante.nombre}` : ''}`,
            precio_lista: precio,
            precio_aplicado: precio,
            precio_manual: false,
            cantidad: qty,
            unidad: producto.unidad,
            stock,
            promo_cantidad_minima: promoSource.promo_cantidad_minima,
            promo_tipo: promoSource.promo_tipo,
            promo_valor: promoSource.promo_valor,
            promo_activo: promoSource.promo_activo,
            producto_promo_cantidad_minima: producto.promo_cantidad_minima,
            producto_promo_tipo: producto.promo_tipo,
            producto_promo_valor: producto.promo_valor,
            producto_promo_activo: producto.promo_activo,
            combo_id: null,
            combo_nombre: null,
            combo_cantidad_unitaria: null,
          }]
      return recalcularCarrito(next)
    })
  }

  function updateCartCantidad(key: string, cantidad: number) {
    setCart(prev => recalcularCarrito(prev.map(i => i.key === key ? { ...i, cantidad } : i)))
  }

  function updateCartPrecio(key: string, precio_aplicado: number) {
    setCart(prev => prev.map(i => i.key === key ? { ...i, precio_aplicado, precio_manual: true } : i))
  }

  // Un combo se agrega entero: sus componentes entran como ítems normales del carrito
  // (mismo trigger de stock que cualquier venta) con el precio prorrateado para que
  // sumen el precio del combo. precio_manual queda en true para que el recálculo por
  // promo por cantidad nunca les toque el precio — el del combo manda.
  function addCombo(combo: Combo, unidades: number) {
    const valorSinCombo = combo.combo_items.reduce((sum, i) => {
      const precio = i.variante?.precio_venta ?? i.producto.precio_venta ?? 0
      return sum + precio * i.cantidad
    }, 0)
    const factor = valorSinCombo > 0 ? combo.precio / valorSinCombo : 0

    setCart(prev => {
      let next = prev
      for (const ci of combo.combo_items) {
        const key = `combo-${combo.id}-${ci.producto_id}-${ci.variante_id ?? 'base'}`
        const precioLista = ci.variante?.precio_venta ?? ci.producto.precio_venta ?? 0
        const precioAplicado = Math.round(precioLista * factor * 100) / 100
        const stock = ci.variante?.stock ?? ci.producto.stock ?? null
        const cantidadASumar = ci.cantidad * unidades
        const existing = next.find(i => i.key === key)
        next = existing
          ? next.map(i => i.key === key ? { ...i, cantidad: i.cantidad + cantidadASumar } : i)
          : [...next, {
              key,
              producto_id: ci.producto_id,
              variante_id: ci.variante_id,
              codigo: ci.producto.codigo,
              detalle: `${ci.producto.detalle}${ci.variante ? ` — ${ci.variante.nombre}` : ''}`,
              precio_lista: precioLista,
              precio_aplicado: precioAplicado,
              precio_manual: true,
              cantidad: cantidadASumar,
              unidad: ci.producto.unidad,
              stock,
              promo_cantidad_minima: null,
              promo_tipo: null,
              promo_valor: null,
              promo_activo: true,
              producto_promo_cantidad_minima: null,
              producto_promo_tipo: null,
              producto_promo_valor: null,
              producto_promo_activo: true,
              combo_id: combo.id,
              combo_nombre: combo.nombre,
              combo_cantidad_unitaria: ci.cantidad,
            }]
      }
      return recalcularCarrito(next)
    })
  }

  function updateComboCantidad(comboId: number, unidades: number) {
    setCart(prev => recalcularCarrito(prev.map(i =>
      i.combo_id === comboId ? { ...i, cantidad: (i.combo_cantidad_unitaria ?? 1) * unidades } : i
    )))
  }

  function removeCombo(comboId: number) {
    setCart(prev => recalcularCarrito(prev.filter(i => i.combo_id !== comboId)))
  }

  // Un descuento se agrega como línea propia (no toca el precio de ningún producto).
  // El % se calcula una sola vez, sobre el subtotal de productos/combos del momento,
  // y ese monto queda congelado — igual que precio_lista o el ajuste de método de pago.
  function addDescuento(descuento: Descuento) {
    setDescuentosCarrito(prev => {
      const existing = prev.find(d => d.descuento_id === descuento.id)
      if (existing) {
        setAviso(`🏷️ ${descuento.nombre} agregado ×${existing.cantidad + 1}`)
        return prev.map(d => d.descuento_id === descuento.id ? { ...d, cantidad: d.cantidad + 1 } : d)
      }
      setAviso(`🏷️ ${descuento.nombre} agregado`)
      const monto = montoDescuento(descuento.tipo, descuento.valor, subtotalProductos)
      return [...prev, {
        descuento_id: descuento.id,
        codigo: descuento.codigo,
        nombre: descuento.nombre,
        monto_unitario: monto,
        cantidad: 1,
      }]
    })
  }

  function updateDescuentoCantidad(descuentoId: number, cantidad: number) {
    setDescuentosCarrito(prev => prev.map(d => d.descuento_id === descuentoId ? { ...d, cantidad } : d))
  }

  function removeDescuento(descuentoId: number) {
    setDescuentosCarrito(prev => prev.filter(d => d.descuento_id !== descuentoId))
  }

  // ── Handlers ────────────────────────────────────────────────────────────────

  function cambiarModoTeclado(numerico: boolean) {
    setModoNumerico(numerico)
    const input = searchInputRef.current
    if (!input) return

    // El atributo se fija a mano (sin esperar el re-render de React) para que
    // el teclado se abra ya con el modo correcto en el mismo focus().
    input.inputMode = numerico ? 'numeric' : 'text'

    if (document.activeElement === input) {
      // El campo ya estaba enfocado (teclado abierto): blur + focus en el
      // siguiente frame fuerza a los navegadores móviles a redibujar el
      // teclado con el nuevo modo.
      input.blur()
      requestAnimationFrame(() => input.focus())
    } else {
      // El campo no tenía foco: el focus() debe ser síncrono dentro del
      // gesto del usuario (click del botón "123") o el navegador no abre
      // el teclado — por eso NO se difiere con requestAnimationFrame acá.
      input.focus()
    }
  }

  function handleProductTap(producto: Producto) {
    const variantesActivas = producto.producto_variantes.filter(v => v.activo)
    if (producto.tiene_variantes && variantesActivas.length > 0) {
      setVarianteSeleccionada(null)
      setCantidadSelector(1)
      setVarianteSelector(producto)
    } else if (!producto.tiene_variantes) {
      const enCarrito = cart.find(i => i.key === `${producto.id}-base`)?.cantidad ?? 0
      if (enCarrito >= (producto.stock ?? 0)) return
      addToCart(producto, null, 1)
    }
  }

  function handleSubmit() {
    if (cart.length === 0) return
    setSubmitError(null)
    startTransition(async () => {
      try {
        const result = await crearPedido({
          items: cart.map(i => ({
            producto_id: i.producto_id,
            variante_id: i.variante_id,
            cantidad: i.cantidad,
            precio_lista: i.precio_lista,
            precio_aplicado: i.precio_aplicado,
            combo_id: i.combo_id,
          })),
          descuentos: descuentosCarrito.map(d => ({
            descuento_id: d.descuento_id,
            nombre: d.nombre,
            monto_unitario: d.monto_unitario,
            cantidad: d.cantidad,
          })),
          notas,
        })
        setOrdenNumero(result.numero_orden)
        setUltimaOrden(result.numero_orden)
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : 'Error al enviar el pedido.')
      }
    })
  }

  function handleNuevoPedido() {
    setCart([])
    setDescuentosCarrito([])
    setNotas('')
    setCartOpen(false)
    setOrdenNumero(null)
    setSelectedCatId(null)
    setSearchQuery('')
    setSubmitError(null)
  }

  // ── Pantalla: orden confirmada ───────────────────────────────────────────────

  if (ordenNumero !== null) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 text-center">
        <p className="mb-1 text-base text-zinc-500">Pedido enviado</p>
        <p className="mb-2 text-sm font-medium uppercase tracking-widest text-zinc-600">N° de orden</p>
        <p className="mb-10 text-[128px] font-bold leading-none tracking-tight text-white">
          {ordenNumero}
        </p>
        <button
          onClick={handleNuevoPedido}
          className="rounded-2xl bg-zinc-800 px-10 py-4 text-base font-semibold text-zinc-100 transition hover:bg-zinc-700 active:scale-95"
        >
          Nuevo pedido
        </button>
      </div>
    )
  }

  // ── Pantalla: carrito ────────────────────────────────────────────────────────

  if (cartOpen) {
    return (
      <>
        <CartView
          cart={cart}
          descuentosCarrito={descuentosCarrito}
          descuentosDisponibles={descuentos}
          notas={notas}
          totalItems={totalItems}
          subtotalProductos={subtotalProductos}
          subtotal={subtotal}
          isPending={isPending}
          submitError={submitError}
          onUpdateCantidad={updateCartCantidad}
          onUpdatePrecio={updateCartPrecio}
          onRemove={key => setCart(prev => recalcularCarrito(prev.filter(i => i.key !== key)))}
          onUpdateComboCantidad={updateComboCantidad}
          onRemoveCombo={removeCombo}
          onAddDescuento={addDescuento}
          onUpdateDescuentoCantidad={updateDescuentoCantidad}
          onRemoveDescuento={removeDescuento}
          onNotasChange={setNotas}
          onClose={() => setCartOpen(false)}
          onCancel={() => { setCart([]); setDescuentosCarrito([]); setNotas(''); setCartOpen(false) }}
          onSubmit={handleSubmit}
        />
        <Toast message={aviso} />
      </>
    )
  }

  // ── Pantalla: principal ──────────────────────────────────────────────────────

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 pb-28">
      {/* Header sticky */}
      <div className="sticky top-0 z-10 space-y-3 bg-zinc-950 px-4 pb-3 pt-4">

        {/* Fila: avatar + nombre + hora + badge HOY */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-400 text-sm font-bold text-zinc-900">
            {vendedorNombre[0].toUpperCase()}
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-zinc-100">{vendedorNombre}</p>
            <Clock />
          </div>
          <div className="flex items-center gap-3">
            {ultimaOrden !== null && (
              <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-300">
                última N° {ultimaOrden}
              </span>
            )}
            <span className="rounded-full bg-orange-400 px-3 py-1 text-xs font-semibold text-zinc-900">
              {pedidosHoy} HOY
            </span>
            <form action={logout}>
              <button className="text-xs text-zinc-600 transition hover:text-zinc-300">Salir</button>
            </form>
          </div>
        </div>

        {/* Buscador + 123 */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-500">⌕</span>
            <input
              ref={searchInputRef}
              type="search"
              inputMode={modoNumerico ? 'numeric' : undefined}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onClick={() => modoNumerico && cambiarModoTeclado(false)}
              placeholder="buscar por código, nombre, categoría..."
              className="w-full rounded-full border border-zinc-800 bg-zinc-900 py-2.5 pl-9 pr-4 text-base text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-orange-400/50"
            />
          </div>
          <button
            onClick={() => cambiarModoTeclado(true)}
            className={`shrink-0 rounded-full px-4 py-2.5 text-xs font-semibold transition ${
              modoNumerico ? 'bg-orange-400 text-zinc-900' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            123
          </button>
        </div>

        {/* Pills de categorías */}
        {!showSearch && (
          <CategoryPills
            categorias={categorias}
            selectedId={selectedCatId}
            onSelect={setSelectedCatId}
          />
        )}
      </div>

      {/* Orden */}
      <div className="flex items-center justify-end gap-1 px-4 pt-2">
        <button
          onClick={() => setOrdenarPorCodigo(false)}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            !ordenarPorCodigo ? 'bg-zinc-800 text-orange-400' : 'text-zinc-600'
          }`}
        >
          A-Z
        </button>
        <button
          onClick={() => setOrdenarPorCodigo(true)}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            ordenarPorCodigo ? 'bg-zinc-800 text-orange-400' : 'text-zinc-600'
          }`}
        >
          COD
        </button>
      </div>

      {/* Combos destacados */}
      {!showSearch && combos.length > 0 && (
        <div className="flex flex-col gap-2 px-4 pt-2">
          {combos.map(c => (
            <ComboCard key={c.id} combo={c} onTap={() => addCombo(c, 1)} />
          ))}
        </div>
      )}

      {/* Descuentos que matchean la búsqueda */}
      {showSearch && descuentosFiltrados.length > 0 && (
        <div className="flex flex-col gap-2 px-4 pt-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-400">Descuentos</p>
          {descuentosFiltrados.map(d => (
            <DescuentoCard key={d.id} descuento={d} onTap={addDescuento} />
          ))}
        </div>
      )}

      {/* Lista de productos */}
      <div className="flex flex-1 flex-col gap-2 px-4 py-2">
        {productosFiltrados.length === 0 && descuentosFiltrados.length === 0 ? (
          <p className="py-16 text-center text-sm text-zinc-600">Sin resultados</p>
        ) : (
          productosFiltrados.map(p => (
            <ProductCard key={p.id} producto={p} onTap={handleProductTap} />
          ))
        )}
      </div>

      {/* Cart pill */}
      <CartPill totalItems={totalItems} subtotal={subtotal} onClick={() => setCartOpen(true)} />

      {/* Modal variante */}
      {varianteSelector && (
        <VarianteModal
          producto={varianteSelector}
          variante={varianteSeleccionada}
          cantidad={cantidadSelector}
          categoriaNombre={
            varianteSelector.categoria_id
              ? (categorias.find(c => c.id === varianteSelector.categoria_id)?.nombre ?? null)
              : null
          }
          onSelectVariante={(v) => {
            setVarianteSeleccionada(v)
            if (cantidadSelector > v.stock) setCantidadSelector(Math.max(1, v.stock))
          }}
          onChangeCantidad={setCantidadSelector}
          onAdd={() => {
            if (varianteSelector && varianteSeleccionada) {
              addToCart(varianteSelector, varianteSeleccionada, cantidadSelector)
              setAviso(`✓ ${varianteSeleccionada.nombre} agregado`)
              // El modal queda abierto para poder sumar otra variante del mismo
              // producto (ej: Azul y Rojo) sin tener que volver a buscarlo.
              setVarianteSeleccionada(null)
              setCantidadSelector(1)
            }
          }}
          onClose={() => setVarianteSelector(null)}
        />
      )}

      <Toast message={aviso} />
    </div>
  )
}
