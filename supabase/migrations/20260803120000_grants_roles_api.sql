-- ============================================================================
-- GRANTs explícitos para los roles de la API (anon / authenticated / service_role)
-- ============================================================================
-- Contexto: las migraciones (`supabase db reset` local y `supabase db push` a
-- prod) se aplican con el rol `postgres`. En las imágenes nuevas del stack local
-- (public.ecr.aws/supabase/postgres:17.6.1.x, CLI 2.111+) el DEFAULT ACL de
-- `postgres` sobre el schema public dejó de incluir los privilegios DML
-- (arwd = SELECT/INSERT/UPDATE/DELETE) para anon/authenticated/service_role:
-- solo quedan Dxtm (TRUNCATE/REFERENCES/TRIGGER/MAINTAIN). El owner del schema
-- (`supabase_admin`) sí conserva el default ACL permisivo, pero no es el rol que
-- corre las migraciones.
--
-- Como este repo nunca tuvo un GRANT explícito, las 14 tablas de public quedaron
-- sin privilegios para la API: PostgREST devuelve `42501 permission denied for
-- table X` incluso en el SELECT de `profiles` que hace el login, lo que bloquea
-- toda la app y toda la suite de tests en local. Producción no se ve afectada
-- porque Supabase hosteado bootstrapea estos grants al crear el proyecto.
--
-- Esto NO abre ningún agujero de seguridad: RLS está habilitado en las 14 tablas
-- y filtra fila por fila. El privilegio de tabla es el nivel PREVIO a RLS; sin
-- él las policies ni se evalúan, con él sigue mandando la policy. `anon` no
-- tiene ninguna policy que le permita nada (todas exigen auth.uid() is not null
-- / fn_rol_actual() / fn_negocio_actual()), así que sigue sin ver nada.
--
-- Se otorga solo DML y NO `ALL` a propósito: `ALL` incluye TRUNCATE, que es el
-- único privilegio del set que RLS *no* filtra.
--
-- Idempotente: GRANT es un merge sobre el ACL, no falla si el privilegio ya
-- existe. Aplicar esta migración en producción es un no-op seguro.
-- ============================================================================

-- 1. Schema — PostgREST necesita USAGE para resolver cualquier objeto.
grant usage on schema public to anon, authenticated, service_role;

-- 2. Tablas existentes (14: profiles, categorias, productos, producto_variantes,
--    metodos_pago, pedidos, pedido_items, movimientos_stock, negocios,
--    auditoria_superadmin, combos, combo_items, descuentos, pedido_descuentos).
grant select, insert, update, delete
  on all tables in schema public
  to anon, authenticated, service_role;

-- 3. Secuencias — todas las PK son bigserial; el nextval() del default de
--    columna corre con los privilegios del rol que inserta.
grant usage, select
  on all sequences in schema public
  to anon, authenticated, service_role;

-- 4. Funciones — Postgres ya otorga EXECUTE a PUBLIC por defecto; lo hacemos
--    explícito para no depender de ese default (fn_eliminar_producto,
--    fn_eliminar_variante, fn_eliminar_combo son SECURITY DEFINER y validan
--    rol/negocio adentro, así que esto no abre nada).
grant execute
  on all functions in schema public
  to anon, authenticated, service_role;

-- 5. Objetos futuros — ALTER DEFAULT PRIVILEGES solo aplica a objetos creados
--    por el rol indicado; las migraciones siempre corren como `postgres`.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables
  to anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  grant usage, select on sequences
  to anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  grant execute on functions
  to anon, authenticated, service_role;
