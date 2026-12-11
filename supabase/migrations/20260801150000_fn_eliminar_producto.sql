-- ============================================================================
-- Borrado real de productos (además de desactivar)
-- ============================================================================
-- pedido_items.producto_id/variante_id y movimientos_stock.producto_id/
-- variante_id referencian a productos/producto_variantes con ON DELETE NO
-- ACTION, así que un DELETE directo falla (23503) apenas el producto tuvo
-- algún movimiento de stock, que es casi siempre. La función limpia el
-- historial de movimientos manuales del producto antes de borrarlo, pero
-- rechaza el borrado si el producto tiene ventas reales (pedido_items):
-- eso sí tiene que quedar en el historial, así que en ese caso hay que
-- desactivar en vez de eliminar.
-- ============================================================================

create or replace function fn_eliminar_producto(p_producto_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_negocio_id bigint;
  v_ventas_count bigint;
begin
  select negocio_id into v_negocio_id from productos where id = p_producto_id;

  if v_negocio_id is null then
    raise exception 'Producto no encontrado.';
  end if;

  if fn_rol_actual() <> 'admin' or v_negocio_id <> fn_negocio_actual() then
    raise exception 'No autorizado.';
  end if;

  select count(*) into v_ventas_count
  from pedido_items pi
  where pi.producto_id = p_producto_id
     or pi.variante_id in (select id from producto_variantes where producto_id = p_producto_id);

  if v_ventas_count > 0 then
    raise exception 'No se puede eliminar: el producto tiene ventas registradas. Desactivalo en su lugar.';
  end if;

  delete from movimientos_stock
  where producto_id = p_producto_id
     or variante_id in (select id from producto_variantes where producto_id = p_producto_id);

  delete from productos where id = p_producto_id; -- cascada a producto_variantes
end;
$$;
