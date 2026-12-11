-- Fix: fn_aplicar_stock_pedido necesita SECURITY DEFINER para que el trigger
-- pueda UPDATE productos y producto_variantes sin que la RLS del cajero lo bloquee.
-- Sin esto, el cobro se registraba en DB pero el stock nunca cambiaba.

create or replace function fn_aplicar_stock_pedido()
returns trigger
security definer
set search_path = public
as $$
declare
  item record;
begin
  -- Cobrar: descuenta stock
  if (tg_op = 'UPDATE' and old.estado <> 'cobrado' and new.estado = 'cobrado') then
    for item in
      select pi.*, p.tiene_variantes
        from pedido_items pi
        join productos p on p.id = pi.producto_id
       where pi.pedido_id = new.id
    loop
      insert into movimientos_stock (producto_id, variante_id, tipo, cantidad, usuario_id, pedido_id, motivo)
      values (item.producto_id, item.variante_id, 'venta', -item.cantidad, new.cajero_id, new.id,
              'Venta - Pedido #' || new.numero_orden);

      if item.tiene_variantes then
        update producto_variantes set stock = stock - item.cantidad where id = item.variante_id;
      else
        update productos set stock = stock - item.cantidad where id = item.producto_id;
      end if;
    end loop;
  end if;

  -- Cancelar cobrado: revierte stock
  if (tg_op = 'UPDATE' and old.estado = 'cobrado' and new.estado = 'cancelado') then
    for item in
      select pi.*, p.tiene_variantes
        from pedido_items pi
        join productos p on p.id = pi.producto_id
       where pi.pedido_id = new.id
    loop
      insert into movimientos_stock (producto_id, variante_id, tipo, cantidad, usuario_id, pedido_id, motivo)
      values (item.producto_id, item.variante_id, 'cancelacion_venta', item.cantidad, new.cajero_id, new.id,
              'Cancelación - Pedido #' || new.numero_orden);

      if item.tiene_variantes then
        update producto_variantes set stock = stock + item.cantidad where id = item.variante_id;
      else
        update productos set stock = stock + item.cantidad where id = item.producto_id;
      end if;
    end loop;
  end if;

  return new;
end;
$$ language plpgsql;
