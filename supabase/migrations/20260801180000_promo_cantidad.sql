-- Ítem 9: promo por cantidad ("llevá 3, pagá menos") en productos y variantes.
-- promo_tipo: 'descuento_pct' (% off precio_venta) | 'precio_fijo' (precio unitario fijo desde la cantidad mínima).
-- Los 3 campos de config van juntos: o los 3 son null (sin promo) o los 3 tienen valor.

alter table productos
  add column promo_cantidad_minima integer check (promo_cantidad_minima is null or promo_cantidad_minima >= 2),
  add column promo_tipo text check (promo_tipo is null or promo_tipo in ('descuento_pct', 'precio_fijo')),
  add column promo_valor numeric(12,2) check (promo_valor is null or promo_valor >= 0),
  add column promo_activo boolean not null default true,
  add constraint chk_promo_producto check (
    (promo_cantidad_minima is null and promo_tipo is null and promo_valor is null)
    or
    (promo_cantidad_minima is not null and promo_tipo is not null and promo_valor is not null)
  ),
  add constraint chk_promo_producto_pct check (
    promo_tipo is distinct from 'descuento_pct' or promo_valor <= 100
  );

alter table producto_variantes
  add column promo_cantidad_minima integer check (promo_cantidad_minima is null or promo_cantidad_minima >= 2),
  add column promo_tipo text check (promo_tipo is null or promo_tipo in ('descuento_pct', 'precio_fijo')),
  add column promo_valor numeric(12,2) check (promo_valor is null or promo_valor >= 0),
  add column promo_activo boolean not null default true,
  add constraint chk_promo_variante check (
    (promo_cantidad_minima is null and promo_tipo is null and promo_valor is null)
    or
    (promo_cantidad_minima is not null and promo_tipo is not null and promo_valor is not null)
  ),
  add constraint chk_promo_variante_pct check (
    promo_tipo is distinct from 'descuento_pct' or promo_valor <= 100
  );
