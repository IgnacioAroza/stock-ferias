export type Descuento = {
  id: number
  codigo: string
  nombre: string
  tipo: 'porcentaje' | 'monto_fijo'
  valor: number
  activo: boolean
  orden: number
}
