import { createClient } from '@supabase/supabase-js'

// Cliente admin para crear/limpiar datos de test (bypasa RLS)
function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.test.local')
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

const PREFIX = '[TEST]'

// negocio_id=1 = negocio Demo (creado por las migraciones)
export const NEGOCIO_TEST = 1

export async function crearCategoriaTest(nombre: string, parentId?: number, negocioId = NEGOCIO_TEST) {
  const db = adminClient()
  const { data, error } = await db
    .from('categorias')
    .insert({ nombre: `${PREFIX} ${nombre}`, parent_id: parentId ?? null, orden: 999, negocio_id: negocioId })
    .select('id, nombre')
    .single()
  if (error) throw error
  return data
}

export async function crearProductoTest(opts: {
  codigo: string
  detalle: string
  categoriaId: number
  precioVenta: number
  stock: number
  costoUnitario?: number
  negocioId?: number
}) {
  const db = adminClient()
  const { data, error } = await db
    .from('productos')
    .insert({
      codigo:          `T-${opts.codigo}`,
      detalle:         `${PREFIX} ${opts.detalle}`,
      categoria_id:    opts.categoriaId,
      costo_unitario:  opts.costoUnitario ?? 0,
      tiene_variantes: false,
      precio_venta:    opts.precioVenta,
      stock:           opts.stock,
      negocio_id:      opts.negocioId ?? NEGOCIO_TEST,
    })
    .select('id, codigo, detalle')
    .single()
  if (error) throw error
  return data
}

export async function crearProductoConVariantesTest(opts: {
  codigo: string
  detalle: string
  categoriaId: number
  variantes: Array<{ nombre: string; precioVenta: number; stock: number }>
}) {
  const db = adminClient()
  const { data: prod, error } = await db
    .from('productos')
    .insert({
      codigo:          `T-${opts.codigo}`,
      detalle:         `${PREFIX} ${opts.detalle}`,
      categoria_id:    opts.categoriaId,
      costo_unitario:  0,
      tiene_variantes: true,
      precio_venta:    null,
      stock:           null,
      negocio_id:      NEGOCIO_TEST,
    })
    .select('id')
    .single()
  if (error) throw error

  const { error: varErr } = await db.from('producto_variantes').insert(
    opts.variantes.map(v => ({
      producto_id:  prod.id,
      nombre:       v.nombre,
      precio_venta: v.precioVenta,
      stock:        v.stock,
    }))
  )
  if (varErr) throw varErr
  return prod
}

export async function crearDescuentoTest(opts: {
  codigo: string
  nombre: string
  tipo: 'porcentaje' | 'monto_fijo'
  valor: number
  activo?: boolean
  negocioId?: number
}) {
  const db = adminClient()
  const { data, error } = await db
    .from('descuentos')
    .insert({
      codigo:     `T-${opts.codigo}`,
      nombre:     `${PREFIX} ${opts.nombre}`,
      tipo:       opts.tipo,
      valor:      opts.valor,
      activo:     opts.activo ?? true,
      negocio_id: opts.negocioId ?? NEGOCIO_TEST,
    })
    .select('id, codigo, nombre')
    .single()
  if (error) throw error
  return data
}

export async function crearComboTest(opts: {
  nombre: string
  precio: number
  items: Array<{ productoId: number; varianteId?: number; cantidad?: number }>
  negocioId?: number
}) {
  const db = adminClient()
  const { data: combo, error } = await db
    .from('combos')
    .insert({
      nombre:     `${PREFIX} ${opts.nombre}`,
      precio:     opts.precio,
      activo:     true,
      negocio_id: opts.negocioId ?? NEGOCIO_TEST,
    })
    .select('id, nombre')
    .single()
  if (error) throw error

  const { error: itemsErr } = await db.from('combo_items').insert(
    opts.items.map(i => ({
      combo_id:    combo.id,
      producto_id: i.productoId,
      variante_id: i.varianteId ?? null,
      cantidad:    i.cantidad ?? 1,
    }))
  )
  if (itemsErr) throw itemsErr
  return combo
}

// Promo por cantidad a nivel producto (ítem9b — suma cantidades entre todas las variantes del mismo producto_id).
// En productos sin variantes es la única promo posible.
export async function setPromoProducto(productoId: number, promo: {
  cantidadMinima: number
  tipo: 'descuento_pct' | 'precio_fijo'
  valor: number
  activo?: boolean
}) {
  const db = adminClient()
  const { error } = await db.from('productos').update({
    promo_cantidad_minima: promo.cantidadMinima,
    promo_tipo:            promo.tipo,
    promo_valor:           promo.valor,
    promo_activo:          promo.activo ?? true,
  }).eq('id', productoId)
  if (error) throw error
}

// Promo por cantidad a nivel variante puntual (ítem9 — gana sobre la promo de producto si ambas aplican).
export async function setPromoVariante(varianteId: number, promo: {
  cantidadMinima: number
  tipo: 'descuento_pct' | 'precio_fijo'
  valor: number
  activo?: boolean
}) {
  const db = adminClient()
  const { error } = await db.from('producto_variantes').update({
    promo_cantidad_minima: promo.cantidadMinima,
    promo_tipo:            promo.tipo,
    promo_valor:           promo.valor,
    promo_activo:          promo.activo ?? true,
  }).eq('id', varianteId)
  if (error) throw error
}

export async function limpiarDatosTest() {
  const db = adminClient()
  // Orden inverso de FK
  await db.from('movimientos_stock').delete().neq('id', 0)
  await db.from('pedido_descuentos').delete().neq('id', 0)
  await db.from('pedido_items').delete().neq('id', 0)
  await db.from('pedidos').delete().neq('id', 0)
  await db.from('producto_variantes').delete().like('nombre', '%TEST%')

  const { data: combos } = await db.from('combos').select('id').like('nombre', `${PREFIX}%`)
  if (combos?.length) {
    await db.from('combo_items').delete().in('combo_id', combos.map(c => c.id))
    await db.from('combos').delete().in('id', combos.map(c => c.id))
  }

  await db.from('descuentos').delete().like('nombre', `${PREFIX}%`)

  const { data: prods } = await db.from('productos').select('id').like('detalle', `${PREFIX}%`)
  if (prods?.length) {
    await db.from('productos').delete().in('id', prods.map(p => p.id))
  }

  const { data: cats } = await db.from('categorias').select('id').like('nombre', `${PREFIX}%`)
  if (cats?.length) {
    await db.from('categorias').delete().in('id', cats.map(c => c.id))
  }
}
