-- ============================================================================
-- Fix: uq_pedido_fecha_numero no estaba scoped por negocio_id
-- ============================================================================
-- La constraint unique(fecha_pedido, numero_orden) es global. Cada negocio
-- numera sus pedidos independientemente arrancando en 1 por día, así que en
-- cuanto dos negocios distintos tengan pedidos el mismo día, sus numero_orden
-- van a colisionar contra esta constraint compartida aunque sean pedidos de
-- negocios totalmente distintos.
--
-- Fix: agregar negocio_id a la constraint.
-- ============================================================================

alter table pedidos drop constraint uq_pedido_fecha_numero;
alter table pedidos add constraint uq_pedido_fecha_numero
  unique (negocio_id, fecha_pedido, numero_orden);
