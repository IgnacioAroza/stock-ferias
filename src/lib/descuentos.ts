export type DescuentoTipo = 'porcentaje' | 'monto_fijo'

/** Monto (positivo) que resta una aplicación del descuento, dado el subtotal de productos/combos del carrito. */
export function montoDescuento(tipo: DescuentoTipo, valor: number, subtotalProductos: number): number {
  if (tipo === 'monto_fijo') return valor
  return Math.round(subtotalProductos * (valor / 100) * 100) / 100
}
