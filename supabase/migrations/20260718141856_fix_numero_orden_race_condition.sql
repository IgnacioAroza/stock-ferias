-- ============================================================================
-- Fix: condición de carrera en fn_asignar_numero_orden()
-- ============================================================================
-- El lock "select ... for update" solo bloquea filas ya existentes. Cuando
-- dos vendedores envían un pedido casi simultáneamente para el mismo
-- (fecha_pedido, negocio_id), ambas transacciones pueden calcular el mismo
-- numero_orden antes de que la primera confirme su insert, porque el lock
-- no cubre la fila nueva que la otra transacción está por crear. Resultado:
-- "duplicate key value violates unique constraint uq_pedido_fecha_numero".
--
-- Fix: usar un advisory lock por (fecha_pedido, negocio_id), que serializa
-- todas las transacciones concurrentes para esa clave, existan filas
-- previas o no.
-- ============================================================================

create or replace function fn_asignar_numero_orden()
returns trigger as $$
begin
  perform pg_advisory_xact_lock(
    hashtextextended(new.fecha_pedido::text || ':' || new.negocio_id::text, 0)
  );

  select coalesce(max(numero_orden), 0) + 1
    into new.numero_orden
    from pedidos
   where fecha_pedido = new.fecha_pedido and negocio_id = new.negocio_id;

  return new;
end;
$$ language plpgsql;
