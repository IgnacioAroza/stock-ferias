-- ============================================================================
-- Fix real: fn_asignar_numero_orden() calculaba max(numero_orden) filtrado
-- por RLS del vendedor invocador
-- ============================================================================
-- La migración anterior (20260718141856) arregló una condición de carrera
-- teórica con un advisory lock, pero el error persistió en producción.
--
-- Causa real: la función no tiene SECURITY DEFINER, así que el
-- "select max(numero_orden) from pedidos where ..." dentro del trigger se
-- ejecuta con los permisos RLS del vendedor que está creando el pedido. La
-- política "Vendedor ve sus pedidos de su negocio" solo permite ver los
-- pedidos donde vendedor_id = auth.uid(). Por lo tanto, cada vendedor
-- calcula el máximo solo sobre SUS PROPIOS pedidos del día, no sobre todos
-- los del negocio.
--
-- Con dos vendedores activos el mismo día: si el vendedor A ya cargó los
-- pedidos #1-4, el vendedor B (cargando su primer pedido del día) ve 0
-- pedidos propios, calcula numero_orden=1, y choca contra el #1 que ya
-- existe → "duplicate key value violates unique constraint
-- uq_pedido_fecha_numero".
--
-- Fix: SECURITY DEFINER para que el trigger vea todos los pedidos del
-- negocio sin el filtro RLS del invocador (mismo patrón ya usado en
-- fn_aplicar_stock_pedido, ver 20260524000001_fix_stock_trigger_security_definer.sql).
-- ============================================================================

create or replace function fn_asignar_numero_orden()
returns trigger
security definer
set search_path = public
as $$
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
