-- ============================================================================
-- Borrado real: bloquear también si hay movimientos de stock
-- ============================================================================
-- fn_eliminar_producto y fn_eliminar_variante borraban movimientos_stock
-- silenciosamente para poder completar el DELETE, perdiendo el historial de
-- ingresos/ajustes/mermas manuales (que es la fuente de auditoría del
-- sistema). Ahora el borrado real queda reservado para productos/variantes
-- que nunca se vendieron NI tuvieron un movimiento de stock cargado — si
-- tienen cualquiera de los dos, hay que desactivar en vez de eliminar.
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
  v_movimientos_count bigint;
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

  select count(*) into v_movimientos_count
  from movimientos_stock ms
  where ms.producto_id = p_producto_id
     or ms.variante_id in (select id from producto_variantes where producto_id = p_producto_id);

  if v_movimientos_count > 0 then
    raise exception 'No se puede eliminar: el producto tiene movimientos de stock registrados (ingresos, ajustes o mermas). Desactivalo en su lugar.';
  end if;

  delete from productos where id = p_producto_id; -- cascada a producto_variantes
end;
$$;

create or replace function fn_eliminar_variante(p_variante_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_negocio_id bigint;
  v_ventas_count bigint;
  v_movimientos_count bigint;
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

  select count(*) into v_movimientos_count
  from movimientos_stock
  where variante_id = p_variante_id;

  if v_movimientos_count > 0 then
    raise exception 'No se puede eliminar: la variante tiene movimientos de stock registrados (ingresos, ajustes o mermas). Desactivala en su lugar.';
  end if;

  delete from producto_variantes where id = p_variante_id;
end;
$$;
