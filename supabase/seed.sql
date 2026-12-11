-- ============================================================================
-- Seed de ejemplo para desarrollo local: un negocio (Demo, creado por las
-- migraciones) con un usuario por rol. Se ejecuta con `supabase db reset`.
-- NO usar estas credenciales en producción: en un proyecto Supabase real
-- el seed no se aplica; crear los usuarios desde el panel de Auth.
-- ============================================================================

-- pgcrypto para hashear contraseñas
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- auth.users
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
(
  'a0000000-0000-0000-0000-000000000001'::uuid,
  '00000000-0000-0000-0000-000000000000'::uuid,
  'authenticated', 'authenticated',
  'test_admin@stockferias.local',
  crypt('testpass123', gen_salt('bf')),
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
  '', '', '', ''
),
(
  'a0000000-0000-0000-0000-000000000002'::uuid,
  '00000000-0000-0000-0000-000000000000'::uuid,
  'authenticated', 'authenticated',
  'test_cajero@stockferias.local',
  crypt('testpass123', gen_salt('bf')),
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
  '', '', '', ''
),
(
  'a0000000-0000-0000-0000-000000000003'::uuid,
  '00000000-0000-0000-0000-000000000000'::uuid,
  'authenticated', 'authenticated',
  'test_vendedor@stockferias.local',
  crypt('testpass123', gen_salt('bf')),
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
  '', '', '', ''
);

-- ---------------------------------------------------------------------------
-- auth.identities (requerido para sign-in por email)
-- ---------------------------------------------------------------------------
insert into auth.identities (
  id, user_id, provider_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at
) values
(
  'a0000000-0000-0000-0000-000000000001'::uuid,
  'a0000000-0000-0000-0000-000000000001'::uuid,
  'test_admin@stockferias.local',
  '{"sub":"a0000000-0000-0000-0000-000000000001","email":"test_admin@stockferias.local"}'::jsonb,
  'email', now(), now(), now()
),
(
  'a0000000-0000-0000-0000-000000000002'::uuid,
  'a0000000-0000-0000-0000-000000000002'::uuid,
  'test_cajero@stockferias.local',
  '{"sub":"a0000000-0000-0000-0000-000000000002","email":"test_cajero@stockferias.local"}'::jsonb,
  'email', now(), now(), now()
),
(
  'a0000000-0000-0000-0000-000000000003'::uuid,
  'a0000000-0000-0000-0000-000000000003'::uuid,
  'test_vendedor@stockferias.local',
  '{"sub":"a0000000-0000-0000-0000-000000000003","email":"test_vendedor@stockferias.local"}'::jsonb,
  'email', now(), now(), now()
);

-- ---------------------------------------------------------------------------
-- public.profiles (negocio_id = 1 = negocio Demo, creado por las migraciones)
-- ---------------------------------------------------------------------------
insert into public.profiles (id, nombre, email, rol, negocio_id) values
  ('a0000000-0000-0000-0000-000000000001', 'Admin Test',    'test_admin@stockferias.local',    'admin',    1),
  ('a0000000-0000-0000-0000-000000000002', 'Cajero Test',   'test_cajero@stockferias.local',   'cajero',   1),
  ('a0000000-0000-0000-0000-000000000003', 'Vendedor Test', 'test_vendedor@stockferias.local', 'vendedor', 1);
