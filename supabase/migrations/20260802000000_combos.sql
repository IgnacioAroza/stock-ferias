-- Combos: bundle de productos/variantes distintos a un precio fijo total
-- (ej: "cuaderno + lapicera + goma" a $X). Al vender, se descompone en
-- pedido_items normales por producto/variante — el trigger de stock
-- (fn_aplicar_stock_pedido) no necesita cambios: solo agrega combo_id
-- como referencia para poder agrupar/reportar.

create table combos (
  id            bigserial primary key,
  negocio_id    bigint not null references negocios(id),
  nombre        varchar(80) not null,
  precio        numeric(12,2) not null check (precio >= 0),
  foto_url      text,
  activo        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index idx_combos_negocio on combos(negocio_id) where activo = true;

create table combo_items (
  id           bigserial primary key,
  combo_id     bigint not null references combos(id) on delete cascade,
  producto_id  bigint not null references productos(id) on delete restrict,
  variante_id  bigint references producto_variantes(id) on delete restrict,
  cantidad     integer not null default 1 check (cantidad > 0),
  constraint uq_combo_item unique (combo_id, producto_id, variante_id)
);

create index idx_combo_items_combo on combo_items(combo_id);

alter table pedido_items add column combo_id bigint references combos(id);
create index idx_pedido_items_combo on pedido_items(combo_id) where combo_id is not null;

alter table combos enable row level security;
alter table combo_items enable row level security;

create policy "Todos ven combos de su negocio" on combos
  for select using (auth.uid() is not null and negocio_id = fn_negocio_actual());

create policy "Admin gestiona combos de su negocio" on combos
  for all using (fn_rol_actual() = 'admin' and negocio_id = fn_negocio_actual());

create policy "Todos ven items de combos de su negocio" on combo_items
  for select using (
    auth.uid() is not null
    and exists (select 1 from combos c where c.id = combo_items.combo_id and c.negocio_id = fn_negocio_actual())
  );

create policy "Admin gestiona items de combos de su negocio" on combo_items
  for all using (
    fn_rol_actual() = 'admin'
    and exists (select 1 from combos c where c.id = combo_items.combo_id and c.negocio_id = fn_negocio_actual())
  );

create trigger trg_combos_updated before update on combos
  for each row execute function fn_set_updated_at();

-- Borrado real: bloquea si el combo tiene ventas registradas (auditoría vía pedido_items.combo_id).
create or replace function fn_eliminar_combo(p_combo_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_negocio_id bigint;
  v_ventas_count bigint;
begin
  select negocio_id into v_negocio_id from combos where id = p_combo_id;

  if v_negocio_id is null then
    raise exception 'Combo no encontrado.';
  end if;

  if fn_rol_actual() <> 'admin' or v_negocio_id <> fn_negocio_actual() then
    raise exception 'No autorizado.';
  end if;

  select count(*) into v_ventas_count from pedido_items where combo_id = p_combo_id;

  if v_ventas_count > 0 then
    raise exception 'No se puede eliminar: el combo tiene ventas registradas. Desactivalo en su lugar.';
  end if;

  delete from combos where id = p_combo_id; -- cascada a combo_items
end;
$$;
