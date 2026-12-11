-- ============================================================================
-- Stock Ferias — Multi-tenant: tabla negocios + negocio_id en tablas
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Tabla negocios
-- ---------------------------------------------------------------------------
create table negocios (
  id         bigserial primary key,
  nombre     varchar(80) not null,
  slug       varchar(40) not null unique,
  activo     boolean not null default true,
  created_at timestamptz not null default now()
);

alter table negocios enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Negocio demo — todos los datos existentes quedan asignados aquí
-- ---------------------------------------------------------------------------
insert into negocios (nombre, slug) values ('Demo', 'demo');
-- Queda con id = 1

-- ---------------------------------------------------------------------------
-- 3. Agregar negocio_id a profiles primero (fn_negocio_actual lo necesita)
-- ---------------------------------------------------------------------------
alter table profiles add column negocio_id bigint references negocios(id);

-- ---------------------------------------------------------------------------
-- 4. fn_negocio_actual() — profiles.negocio_id ya existe, la función es válida
-- ---------------------------------------------------------------------------
create or replace function fn_negocio_actual()
returns bigint language sql stable security definer
set search_path = public as $$
  select negocio_id from profiles where id = auth.uid()
$$;

-- Política de negocios: cada usuario ve solo su negocio; root usa service_role
create policy "Usuarios ven su negocio" on negocios
  for select using (id = fn_negocio_actual());

-- ---------------------------------------------------------------------------
-- 5. Agregar negocio_id al resto de las tablas
-- ---------------------------------------------------------------------------
alter table categorias   add column negocio_id bigint references negocios(id);
alter table productos    add column negocio_id bigint references negocios(id);
alter table metodos_pago add column negocio_id bigint references negocios(id);
alter table pedidos      add column negocio_id bigint references negocios(id);

-- ---------------------------------------------------------------------------
-- 6. Migrar datos existentes al negocio demo
-- ---------------------------------------------------------------------------
update profiles     set negocio_id = 1 where email not like '%root@%';
update categorias   set negocio_id = 1;
update productos    set negocio_id = 1;
update metodos_pago set negocio_id = 1;
update pedidos      set negocio_id = 1;

-- ---------------------------------------------------------------------------
-- 7. NOT NULL donde corresponde (profiles.negocio_id queda nullable: root = NULL)
-- ---------------------------------------------------------------------------
alter table categorias   alter column negocio_id set not null;
alter table productos    alter column negocio_id set not null;
alter table metodos_pago alter column negocio_id set not null;
alter table pedidos      alter column negocio_id set not null;

-- ---------------------------------------------------------------------------
-- 8. Índices
-- ---------------------------------------------------------------------------
create index idx_profiles_negocio     on profiles(negocio_id) where negocio_id is not null;
create index idx_categorias_negocio   on categorias(negocio_id);
create index idx_productos_negocio    on productos(negocio_id);
create index idx_metodos_pago_negocio on metodos_pago(negocio_id);
create index idx_pedidos_negocio      on pedidos(negocio_id);

-- ---------------------------------------------------------------------------
-- 9. Numero de orden correlativo por negocio + fecha (no comparte secuencia entre negocios)
-- ---------------------------------------------------------------------------
create or replace function fn_asignar_numero_orden()
returns trigger as $$
begin
  perform 1 from pedidos
   where fecha_pedido = new.fecha_pedido and negocio_id = new.negocio_id
   for update;

  select coalesce(max(numero_orden), 0) + 1
    into new.numero_orden
    from pedidos
   where fecha_pedido = new.fecha_pedido and negocio_id = new.negocio_id;

  return new;
end;
$$ language plpgsql;

-- ---------------------------------------------------------------------------
-- 10. Actualizar políticas RLS — aislar datos por negocio
-- ---------------------------------------------------------------------------

-- profiles
drop policy if exists "Admin ve todos los perfiles"  on profiles;
drop policy if exists "Cajero ve todos los perfiles" on profiles;
drop policy if exists "Admin gestiona perfiles"      on profiles;

create policy "Admin ve perfiles de su negocio" on profiles
  for select using (fn_rol_actual() = 'admin' and negocio_id = fn_negocio_actual());
create policy "Cajero ve perfiles de su negocio" on profiles
  for select using (fn_rol_actual() = 'cajero' and negocio_id = fn_negocio_actual());
create policy "Admin gestiona perfiles de su negocio" on profiles
  for all using (fn_rol_actual() = 'admin' and negocio_id = fn_negocio_actual());

-- categorias
drop policy if exists "Todos ven categorias"      on categorias;
drop policy if exists "Admin gestiona categorias" on categorias;

create policy "Todos ven categorias de su negocio" on categorias
  for select using (auth.uid() is not null and negocio_id = fn_negocio_actual());
create policy "Admin gestiona categorias de su negocio" on categorias
  for all using (fn_rol_actual() = 'admin' and negocio_id = fn_negocio_actual());

-- productos
drop policy if exists "Todos ven productos"      on productos;
drop policy if exists "Admin gestiona productos" on productos;

create policy "Todos ven productos de su negocio" on productos
  for select using (auth.uid() is not null and negocio_id = fn_negocio_actual());
create policy "Admin gestiona productos de su negocio" on productos
  for all using (fn_rol_actual() = 'admin' and negocio_id = fn_negocio_actual());

-- producto_variantes — aislado por join con productos (no necesita negocio_id propio)
drop policy if exists "Todos ven variantes"      on producto_variantes;
drop policy if exists "Admin gestiona variantes" on producto_variantes;

create policy "Todos ven variantes de su negocio" on producto_variantes
  for select using (
    auth.uid() is not null
    and exists (
      select 1 from productos p where p.id = producto_id and p.negocio_id = fn_negocio_actual()
    )
  );
create policy "Admin gestiona variantes de su negocio" on producto_variantes
  for all using (
    fn_rol_actual() = 'admin'
    and exists (
      select 1 from productos p where p.id = producto_id and p.negocio_id = fn_negocio_actual()
    )
  );

-- metodos_pago
drop policy if exists "Todos ven metodos de pago"             on metodos_pago;
drop policy if exists "Admin y cajero editan metodos de pago" on metodos_pago;

create policy "Todos ven metodos de pago de su negocio" on metodos_pago
  for select using (auth.uid() is not null and negocio_id = fn_negocio_actual());
create policy "Admin y cajero editan metodos de pago de su negocio" on metodos_pago
  for all using (fn_rol_actual() in ('admin', 'cajero') and negocio_id = fn_negocio_actual());

-- pedidos
drop policy if exists "Vendedor ve sus pedidos"               on pedidos;
drop policy if exists "Vendedor crea pedidos"                 on pedidos;
drop policy if exists "Vendedor edita sus pedidos pendientes" on pedidos;
drop policy if exists "Cajero y admin ven todos los pedidos"  on pedidos;
drop policy if exists "Cajero y admin actualizan pedidos"     on pedidos;

create policy "Vendedor ve sus pedidos de su negocio" on pedidos
  for select using (
    fn_rol_actual() = 'vendedor' and vendedor_id = auth.uid() and negocio_id = fn_negocio_actual()
  );
create policy "Vendedor crea pedidos en su negocio" on pedidos
  for insert with check (
    fn_rol_actual() = 'vendedor' and vendedor_id = auth.uid() and negocio_id = fn_negocio_actual()
  );
create policy "Vendedor edita sus pedidos pendientes de su negocio" on pedidos
  for update using (
    fn_rol_actual() = 'vendedor' and vendedor_id = auth.uid()
    and estado = 'pendiente' and negocio_id = fn_negocio_actual()
  );
create policy "Cajero y admin ven pedidos de su negocio" on pedidos
  for select using (fn_rol_actual() in ('cajero', 'admin') and negocio_id = fn_negocio_actual());
create policy "Cajero y admin actualizan pedidos de su negocio" on pedidos
  for update using (fn_rol_actual() in ('cajero', 'admin') and negocio_id = fn_negocio_actual());

-- pedido_items
drop policy if exists "Cajero y admin gestionan items" on pedido_items;

create policy "Cajero y admin gestionan items de su negocio" on pedido_items
  for all using (
    fn_rol_actual() in ('cajero', 'admin')
    and exists (
      select 1 from pedidos p where p.id = pedido_id and p.negocio_id = fn_negocio_actual()
    )
  );

-- movimientos_stock
drop policy if exists "Todos ven movimientos"                     on movimientos_stock;
drop policy if exists "Admin y cajero crean movimientos manuales" on movimientos_stock;

create policy "Todos ven movimientos de su negocio" on movimientos_stock
  for select using (
    auth.uid() is not null
    and exists (
      select 1 from productos p where p.id = producto_id and p.negocio_id = fn_negocio_actual()
    )
  );
create policy "Admin y cajero crean movimientos de su negocio" on movimientos_stock
  for insert with check (
    fn_rol_actual() in ('admin', 'cajero')
    and exists (
      select 1 from productos p where p.id = producto_id and p.negocio_id = fn_negocio_actual()
    )
  );
