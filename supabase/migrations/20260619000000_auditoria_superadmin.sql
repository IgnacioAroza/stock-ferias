-- ============================================================
-- Stock Ferias — Sistema de Ventas para Feria
-- Migración: Auditoría de acciones del superadmin
-- ============================================================

-- -----------------------------------------------------------
-- 1. Enum de tipos de acción
-- -----------------------------------------------------------
create type tipo_accion_auditoria as enum (
  'crear_negocio',
  'toggle_negocio',
  'editar_negocio',
  'crear_usuario',
  'toggle_usuario',
  'cambiar_rol',
  'resetear_password'
);

-- -----------------------------------------------------------
-- 2. Tabla de auditoría
-- -----------------------------------------------------------
create table auditoria_superadmin (
  id          bigserial primary key,
  actor_id    uuid references profiles(id),           -- UUID del superadmin que ejecutó la acción
  actor_email text not null,                          -- snapshot del email (denormalizado)
  accion      tipo_accion_auditoria not null,
  negocio_id  bigint references negocios(id),         -- negocio afectado (nullable: ej. antes de crearse)
  target      text,                                   -- nombre/usuario/id del objeto afectado (legible)
  detalle     jsonb,                                  -- contexto adicional (rol, slug, activo, etc.)
  created_at  timestamptz not null default now()
);

-- -----------------------------------------------------------
-- 3. Índices
-- -----------------------------------------------------------
create index idx_auditoria_fecha   on auditoria_superadmin(created_at desc);
create index idx_auditoria_negocio on auditoria_superadmin(negocio_id) where negocio_id is not null;
create index idx_auditoria_accion  on auditoria_superadmin(accion);

-- -----------------------------------------------------------
-- 4. RLS — sin policies públicas
-- Solo accesible vía service_role (createAdminClient).
-- El superadmin opera exclusivamente con esa clave.
-- -----------------------------------------------------------
alter table auditoria_superadmin enable row level security;
