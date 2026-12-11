-- ============================================================================
-- Stock Ferias — Schema completo (v2 + costo_unitario en variantes)
-- ============================================================================

create extension if not exists "uuid-ossp";

-- ---------------------------------------------------------------------------
-- 1. Types
-- ---------------------------------------------------------------------------
create type rol_usuario as enum ('admin', 'vendedor', 'cajero');
create type estado_pedido as enum ('pendiente', 'cobrado', 'cancelado');
create type tipo_movimiento as enum (
  'venta', 'cancelacion_venta', 'ingreso', 'ajuste', 'merma'
);

-- ---------------------------------------------------------------------------
-- 2. Profiles
-- ---------------------------------------------------------------------------
create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nombre     text not null,
  email      text not null unique,
  rol        rol_usuario not null default 'vendedor',
  activo     boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_profiles_rol on profiles(rol) where activo = true;

-- ---------------------------------------------------------------------------
-- 3. Categorias
-- ---------------------------------------------------------------------------
create table categorias (
  id         bigserial primary key,
  nombre     varchar(60) not null,
  parent_id  bigint references categorias(id) on delete restrict,
  orden      integer not null default 0,
  icono      varchar(10),
  activo     boolean not null default true,
  created_at timestamptz not null default now(),
  constraint uq_categoria_nombre_parent unique (nombre, parent_id)
);

create index idx_categorias_parent on categorias(parent_id) where activo = true;

-- ---------------------------------------------------------------------------
-- 4. Productos
-- ---------------------------------------------------------------------------
create table productos (
  id               bigserial primary key,
  codigo           varchar(20) not null unique,
  detalle          varchar(80) not null,
  categoria_id     bigint references categorias(id) on delete restrict,
  unidad           varchar(20) not null default 'unidad',
  costo_unitario   numeric(12,2) not null check (costo_unitario >= 0),
  tiene_variantes  boolean not null default false,
  precio_venta     numeric(12,2) check (precio_venta is null or precio_venta >= 0),
  stock            integer check (stock is null or stock >= 0),
  barcode          text,
  foto_url         text,
  activo           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint chk_producto_sin_variantes check (
    (tiene_variantes = false and precio_venta is not null and stock is not null)
    or
    (tiene_variantes = true and precio_venta is null and stock is null)
  )
);

create index idx_productos_codigo    on productos(codigo) where activo = true;
create index idx_productos_categoria on productos(categoria_id) where activo = true;
create index idx_productos_detalle   on productos using gin (to_tsvector('spanish', detalle));

-- ---------------------------------------------------------------------------
-- 5. Variantes
-- ---------------------------------------------------------------------------
create table producto_variantes (
  id             bigserial primary key,
  producto_id    bigint not null references productos(id) on delete cascade,
  nombre         varchar(60) not null,
  precio_venta   numeric(12,2) not null check (precio_venta >= 0),
  costo_unitario numeric(12,2),
  stock          integer not null default 0 check (stock >= 0),
  barcode        text,
  foto_url       text,
  activo         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint uq_variante_producto_nombre unique (producto_id, nombre)
);

create index idx_variantes_producto on producto_variantes(producto_id) where activo = true;

-- ---------------------------------------------------------------------------
-- 6. Métodos de pago + seed inicial
-- ---------------------------------------------------------------------------
create table metodos_pago (
  id                bigserial primary key,
  nombre            varchar(40) not null unique,
  ajuste_porcentaje numeric(5,2) not null default 0,
  activo            boolean not null default true,
  orden             integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index idx_metodos_pago_activo on metodos_pago(orden) where activo = true;

insert into metodos_pago (nombre, ajuste_porcentaje, orden) values
  ('Efectivo',      -5.00, 1),
  ('Transferencia',  0.00, 2),
  ('QR',             3.00, 3),
  ('Débito',         5.00, 4),
  ('Crédito',       15.00, 5);

-- ---------------------------------------------------------------------------
-- 7. Pedidos
-- ---------------------------------------------------------------------------
create table pedidos (
  id                         bigserial primary key,
  fecha_pedido               date not null default current_date,
  vendedor_id                uuid not null references profiles(id),
  numero_orden               integer not null,
  estado                     estado_pedido not null default 'pendiente',
  subtotal                   numeric(12,2) not null default 0,
  metodo_pago_id             bigint references metodos_pago(id),
  ajuste_porcentaje_aplicado numeric(5,2),
  total_cobrado              numeric(12,2),
  notas                      text,
  cajero_id                  uuid references profiles(id),
  created_at                 timestamptz not null default now(),
  cobrado_at                 timestamptz,
  cancelado_at               timestamptz,
  cancelado_motivo           text,
  constraint uq_pedido_fecha_numero unique (fecha_pedido, numero_orden),
  constraint chk_pedido_cobrado check (
    (estado <> 'cobrado') or
    (metodo_pago_id is not null and total_cobrado is not null and cobrado_at is not null)
  )
);

create index idx_pedidos_fecha     on pedidos(fecha_pedido desc);
create index idx_pedidos_estado    on pedidos(estado);
create index idx_pedidos_vendedor  on pedidos(vendedor_id);
create index idx_pedidos_pendientes on pedidos(created_at) where estado = 'pendiente';

-- ---------------------------------------------------------------------------
-- 8. Pedido items
-- ---------------------------------------------------------------------------
create table pedido_items (
  id              bigserial primary key,
  pedido_id       bigint not null references pedidos(id) on delete cascade,
  producto_id     bigint not null references productos(id),
  variante_id     bigint references producto_variantes(id),
  cantidad        integer not null check (cantidad > 0),
  precio_lista    numeric(12,2) not null,
  precio_aplicado numeric(12,2) not null,
  created_at      timestamptz not null default now(),
  constraint chk_precios_no_negativos check (precio_lista >= 0 and precio_aplicado >= 0)
);

create index idx_pedido_items_pedido   on pedido_items(pedido_id);
create index idx_pedido_items_producto on pedido_items(producto_id);
create index idx_pedido_items_variante on pedido_items(variante_id) where variante_id is not null;

-- ---------------------------------------------------------------------------
-- 9. Movimientos de stock
-- ---------------------------------------------------------------------------
create table movimientos_stock (
  id          bigserial primary key,
  producto_id bigint not null references productos(id),
  variante_id bigint references producto_variantes(id),
  tipo        tipo_movimiento not null,
  cantidad    integer not null,
  motivo      text,
  usuario_id  uuid references profiles(id),
  pedido_id   bigint references pedidos(id),
  created_at  timestamptz not null default now()
);

create index idx_mov_stock_producto on movimientos_stock(producto_id, created_at desc);
create index idx_mov_stock_variante on movimientos_stock(variante_id, created_at desc) where variante_id is not null;
create index idx_mov_stock_pedido   on movimientos_stock(pedido_id) where pedido_id is not null;
create index idx_mov_stock_fecha    on movimientos_stock(created_at desc);

-- ============================================================================
-- FUNCIONES Y TRIGGERS
-- ============================================================================

create or replace function fn_asignar_numero_orden()
returns trigger as $$
begin
  perform 1 from pedidos where fecha_pedido = new.fecha_pedido for update;
  select coalesce(max(numero_orden), 0) + 1
    into new.numero_orden
    from pedidos
   where fecha_pedido = new.fecha_pedido;
  return new;
end;
$$ language plpgsql;

create trigger trg_pedidos_numero_orden
  before insert on pedidos
  for each row
  when (new.numero_orden is null or new.numero_orden = 0)
  execute function fn_asignar_numero_orden();

create or replace function fn_set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_productos_updated    before update on productos          for each row execute function fn_set_updated_at();
create trigger trg_variantes_updated    before update on producto_variantes  for each row execute function fn_set_updated_at();
create trigger trg_metodos_pago_updated before update on metodos_pago        for each row execute function fn_set_updated_at();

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

create trigger trg_pedidos_stock
  after update on pedidos
  for each row execute function fn_aplicar_stock_pedido();

-- ============================================================================
-- RLS
-- ============================================================================

alter table profiles          enable row level security;
alter table categorias        enable row level security;
alter table productos         enable row level security;
alter table producto_variantes enable row level security;
alter table metodos_pago      enable row level security;
alter table pedidos           enable row level security;
alter table pedido_items      enable row level security;
alter table movimientos_stock enable row level security;

create or replace function fn_rol_actual()
returns rol_usuario as $$
  select rol from profiles where id = auth.uid() and activo = true;
$$ language sql stable security definer;

-- profiles
create policy "Todos ven su propio perfil"  on profiles for select using (auth.uid() = id);
create policy "Admin ve todos los perfiles" on profiles for select using (fn_rol_actual() = 'admin');
create policy "Cajero ve todos los perfiles" on profiles for select using (fn_rol_actual() = 'cajero');
create policy "Admin gestiona perfiles"     on profiles for all    using (fn_rol_actual() = 'admin');

-- categorias
create policy "Todos ven categorias"    on categorias for select using (auth.uid() is not null);
create policy "Admin gestiona categorias" on categorias for all  using (fn_rol_actual() = 'admin');

-- productos
create policy "Todos ven productos"     on productos for select using (auth.uid() is not null);
create policy "Admin gestiona productos" on productos for all   using (fn_rol_actual() = 'admin');

-- producto_variantes
create policy "Todos ven variantes"     on producto_variantes for select using (auth.uid() is not null);
create policy "Admin gestiona variantes" on producto_variantes for all  using (fn_rol_actual() = 'admin');

-- metodos_pago
create policy "Todos ven metodos de pago"          on metodos_pago for select using (auth.uid() is not null);
create policy "Admin y cajero editan metodos de pago" on metodos_pago for all using (fn_rol_actual() in ('admin', 'cajero'));

-- pedidos
create policy "Vendedor ve sus pedidos"            on pedidos for select using (fn_rol_actual() = 'vendedor' and vendedor_id = auth.uid());
create policy "Vendedor crea pedidos"              on pedidos for insert with check (fn_rol_actual() = 'vendedor' and vendedor_id = auth.uid());
create policy "Vendedor edita sus pedidos pendientes" on pedidos for update using (fn_rol_actual() = 'vendedor' and vendedor_id = auth.uid() and estado = 'pendiente');
create policy "Cajero y admin ven todos los pedidos" on pedidos for select using (fn_rol_actual() in ('cajero', 'admin'));
create policy "Cajero y admin actualizan pedidos"  on pedidos for update using (fn_rol_actual() in ('cajero', 'admin'));

-- pedido_items
create policy "Ver items de pedidos accesibles" on pedido_items
  for select using (exists (select 1 from pedidos p where p.id = pedido_id));

create policy "Vendedor gestiona items de sus pedidos pendientes" on pedido_items
  for all using (
    exists (select 1 from pedidos p where p.id = pedido_id and p.vendedor_id = auth.uid() and p.estado = 'pendiente')
  );

create policy "Cajero y admin gestionan items" on pedido_items
  for all using (fn_rol_actual() in ('cajero', 'admin'));

-- movimientos_stock
create policy "Todos ven movimientos"                   on movimientos_stock for select using (auth.uid() is not null);
create policy "Admin y cajero crean movimientos manuales" on movimientos_stock for insert with check (fn_rol_actual() in ('admin', 'cajero'));

-- ============================================================================
-- REALTIME
-- ============================================================================
alter publication supabase_realtime add table pedidos;
alter publication supabase_realtime add table pedido_items;
