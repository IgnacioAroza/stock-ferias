-- Descuentos y promociones: catálogo de descuentos nombrados, independientes de
-- productos puntuales, que el vendedor aplica a mano desde el carrito. Se muestran
-- como una línea negativa aparte (no tocan el precio del producto en sí) y son
-- acumulables (el mismo descuento se puede aplicar varias veces al mismo pedido).
--
-- tipo 'porcentaje': valor 0-100, se calcula sobre el subtotal de productos/combos
--   del carrito en el momento de agregarlo y ese monto queda congelado (snapshot),
--   igual que precio_lista o el ajuste de método de pago.
-- tipo 'monto_fijo': valor es el monto fijo que se resta por aplicación.

create table descuentos (
  id           bigserial primary key,
  negocio_id   bigint not null references negocios(id),
  codigo       varchar(20) not null,
  nombre       varchar(60) not null,
  tipo         text not null check (tipo in ('porcentaje', 'monto_fijo')),
  valor        numeric(12,2) not null check (valor >= 0),
  activo       boolean not null default true,
  orden        integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint chk_descuento_pct check (tipo <> 'porcentaje' or valor <= 100),
  constraint uq_descuento_codigo_negocio unique (negocio_id, codigo)
);

create index idx_descuentos_negocio on descuentos(negocio_id) where activo = true;

create trigger trg_descuentos_updated before update on descuentos
  for each row execute function fn_set_updated_at();

-- Snapshot de cada descuento aplicado a un pedido — nombre y monto quedan copiados
-- para que editar/borrar el descuento después no altere pedidos ya cargados.
create table pedido_descuentos (
  id              bigserial primary key,
  pedido_id       bigint not null references pedidos(id) on delete cascade,
  descuento_id    bigint references descuentos(id),
  nombre          varchar(60) not null,
  monto_unitario  numeric(12,2) not null check (monto_unitario >= 0),
  cantidad        integer not null default 1 check (cantidad > 0),
  created_at      timestamptz not null default now()
);

create index idx_pedido_descuentos_pedido on pedido_descuentos(pedido_id);

alter table descuentos enable row level security;
alter table pedido_descuentos enable row level security;

create policy "Todos ven descuentos de su negocio" on descuentos
  for select using (auth.uid() is not null and negocio_id = fn_negocio_actual());

create policy "Admin gestiona descuentos de su negocio" on descuentos
  for all using (fn_rol_actual() = 'admin' and negocio_id = fn_negocio_actual());

create policy "Ver descuentos de pedidos accesibles" on pedido_descuentos
  for select using (
    exists (select 1 from pedidos p where p.id = pedido_descuentos.pedido_id)
  );

create policy "Vendedor gestiona descuentos de sus pedidos pendientes" on pedido_descuentos
  for all using (
    exists (
      select 1 from pedidos p
      where p.id = pedido_descuentos.pedido_id
        and p.vendedor_id = auth.uid()
        and p.estado = 'pendiente'
    )
  );

create policy "Cajero y admin gestionan descuentos de su negocio" on pedido_descuentos
  for all using (
    fn_rol_actual() in ('cajero', 'admin')
    and exists (select 1 from pedidos p where p.id = pedido_descuentos.pedido_id and p.negocio_id = fn_negocio_actual())
  );
