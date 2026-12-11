-- ============================================================================
-- Borrado real de variantes (además de desactivar)
-- ============================================================================
-- Mismo criterio que fn_eliminar_producto: pedido_items.variante_id y
-- movimientos_stock.variante_id referencian sin cascade, así que un DELETE
-- directo falla apenas la variante tuvo algún movimiento de stock. La función
-- limpia el historial de movimientos manuales de la variante antes de
-- borrarla, pero rechaza el borrado si tiene ventas reales (pedido_items).
-- ============================================================================

create or replace function fn_eliminar_variante(p_variante_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_negocio_id bigint;
  v_ventas_count bigint;
begin
  select p.negocio_id into v_negocio_id
  from producto_variantes pv
  join productos p on p.id = pv.producto_id
  where pv.id = p_variante_id;

  if v_negocio_id is null then
    raise exception 'Variante no encontrada.';
  end if;

  if fn_rol_actual() <> 'admin' or v_negocio_id <> fn_negocio_actual() then
    raise exception 'No autorizado.';
  end if;

  select count(*) into v_ventas_count
  from pedido_items
  where variante_id = p_variante_id;

  if v_ventas_count > 0 then
    raise exception 'No se puede eliminar: la variante tiene ventas registradas. Desactivala en su lugar.';
  end if;

  delete from movimientos_stock where variante_id = p_variante_id;
  delete from producto_variantes where id = p_variante_id;
end;
$$;
