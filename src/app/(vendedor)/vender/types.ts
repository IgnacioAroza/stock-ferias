export type Categoria = {
  id: number
  nombre: string
  parent_id: number | null
  icono: string | null
  orden: number
}

export type PromoConfig = {
  promo_cantidad_minima: number | null
  promo_tipo: 'descuento_pct' | 'precio_fijo' | null
  promo_valor: number | null
  promo_activo: boolean
}

export type Variante = PromoConfig & {
  id: number
  nombre: string
  precio_venta: number
  stock: number
  activo: boolean
  foto_url: string | null
}

export type Producto = PromoConfig & {
  id: number
  codigo: string
  detalle: string
  categoria_id: number | null
  unidad: string
  tiene_variantes: boolean
  precio_venta: number | null
  stock: number | null
  foto_url: string | null
  producto_variantes: Variante[]
}

export type CartItem = PromoConfig & {
  key: string
  producto_id: number
  variante_id: number | null
  codigo: string
  detalle: string
  precio_lista: number
  precio_aplicado: number
  precio_manual: boolean
  cantidad: number
  unidad: string
  stock: number | null
  // Promo a nivel producto (suma la cantidad de todas las variantes de este producto en el carrito).
  // Distinta de la promo propia (arriba), que solo mira la cantidad de este ítem puntual.
  producto_promo_cantidad_minima: number | null
  producto_promo_tipo: 'descuento_pct' | 'precio_fijo' | null
  producto_promo_valor: number | null
  producto_promo_activo: boolean
  // Si este ítem vino de un combo: id/nombre del combo y cuánto de este producto entra
  // en UN combo (para escalar cantidad de a "combos enteros" en el carrito).
  combo_id: number | null
  combo_nombre: string | null
  combo_cantidad_unitaria: number | null
}

export type ComboItemVendedor = {
  producto_id: number
  variante_id: number | null
  cantidad: number
  producto: {
    codigo: string
    detalle: string
    unidad: string
    foto_url: string | null
    precio_venta: number | null
    stock: number | null
  }
  variante: { nombre: string; precio_venta: number; stock: number; foto_url: string | null } | null
}

export type Combo = {
  id: number
  nombre: string
  precio: number
  foto_url: string | null
  combo_items: ComboItemVendedor[]
}

export type Descuento = {
  id: number
  codigo: string
  nombre: string
  tipo: 'porcentaje' | 'monto_fijo'
  valor: number
}

export type DescuentoCartItem = {
  descuento_id: number
  codigo: string
  nombre: string
  monto_unitario: number // ya calculado (snapshot), positivo — se resta del subtotal
  cantidad: number
}
