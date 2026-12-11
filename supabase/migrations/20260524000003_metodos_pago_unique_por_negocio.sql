-- Cambia la constraint unique de metodos_pago.nombre (global)
-- a unique(nombre, negocio_id) para permitir el mismo nombre en distintos negocios.

alter table metodos_pago drop constraint metodos_pago_nombre_key;
alter table metodos_pago add constraint metodos_pago_nombre_negocio_key unique (nombre, negocio_id);
