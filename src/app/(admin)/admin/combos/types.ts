export type ProductoSimple = {
  id: number
  codigo: string
  detalle: string
  tiene_variantes: boolean
  precio_venta: number | null
  activo: boolean
  producto_variantes: { id: number; nombre: string; precio_venta: number; activo: boolean }[]
}

export type ComboItem = {
  id: number
  producto_id: number
  variante_id: number | null
  cantidad: number
  producto: { codigo: string; detalle: string } | null
  variante: { nombre: string } | null
}

export type Combo = {
  id: number
  nombre: string
  precio: number
  foto_url: string | null
  activo: boolean
  combo_items: ComboItem[]
}
