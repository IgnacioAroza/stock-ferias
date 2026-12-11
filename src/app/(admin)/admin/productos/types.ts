export type CategoriaSimple = {
  id: number
  nombre: string
  parent_id: number | null
  orden: number
  activo: boolean
}

export type Variante = {
  id: number
  nombre: string
  precio_venta: number
  costo_unitario: number | null
  stock: number
  activo: boolean
  foto_url: string | null
  promo_cantidad_minima: number | null
  promo_tipo: 'descuento_pct' | 'precio_fijo' | null
  promo_valor: number | null
  promo_activo: boolean
}

export type Producto = {
  id: number
  codigo: string
  detalle: string
  categoria_id: number | null
  unidad: string
  costo_unitario: number
  tiene_variantes: boolean
  precio_venta: number | null
  stock: number | null
  activo: boolean
  foto_url: string | null
  categorias: { nombre: string } | null
  producto_variantes: Variante[]
  promo_cantidad_minima: number | null
  promo_tipo: 'descuento_pct' | 'precio_fijo' | null
  promo_valor: number | null
  promo_activo: boolean
}

export type MovimientoReciente = {
  id: number
  tipo: 'venta' | 'cancelacion_venta' | 'ingreso' | 'ajuste' | 'merma'
  cantidad: number
  motivo: string | null
  created_at: string
  variante_nombre: string | null
}
