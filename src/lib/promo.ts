export type PromoConfig = {
  promo_cantidad_minima: number | null
  promo_tipo: 'descuento_pct' | 'precio_fijo' | null
  promo_valor: number | null
  promo_activo: boolean
}

/** Precio unitario aplicable según la promo por cantidad, o el precio de lista si no corresponde. */
export function precioConPromo(precioLista: number, promo: PromoConfig | null, cantidad: number): number {
  if (!promo || !promo.promo_activo) return precioLista
  const { promo_cantidad_minima, promo_tipo, promo_valor } = promo
  if (promo_cantidad_minima === null || promo_tipo === null || promo_valor === null) return precioLista
  if (cantidad < promo_cantidad_minima) return precioLista

  const precio = promo_tipo === 'precio_fijo'
    ? promo_valor
    : precioLista * (1 - promo_valor / 100)

  return Math.round(Math.max(0, precio) * 100) / 100
}
