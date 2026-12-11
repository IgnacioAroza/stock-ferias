# AGENTS.md — Stock Ferias

Instrucciones para quien modifique este repositorio (personas y asistentes de IA).

## Qué es

Sistema de punto de venta para ferias de librería/papelería. Flujo: el vendedor carga un pedido desde el celular, el cajero lo cobra en la PC, y el stock se descuenta automáticamente. Ver `README.md` para instalación y deploy.

## Stack

Next.js 16 (App Router) + React 19 + TypeScript, Tailwind CSS v4, Supabase (PostgreSQL, Auth, Realtime, Storage), exportes con `xlsx` y `jspdf`, tests E2E con Playwright. Gestor de paquetes: **pnpm**.

## Estructura de carpetas

```
src/
  proxy.ts            → middleware de Next: sesión, redirección a /login, timeout por inactividad
  app/
    login/            → inicio de sesión
    (admin)/admin/    → ABM de productos, variantes, categorías, combos, descuentos, usuarios
    (vendedor)/vender → punto de venta móvil
    (caja)/caja       → cobro en PC (Realtime)
    (reportes)/       → dashboard, reportes, stock, métodos de pago
    offline/          → fallback del service worker (PWA)
  components/         → componentes compartidos (Sidebar, botones, exportes, etc.)
  lib/
    auth.ts           → requireRole(): valida sesión, rol y negocio activo
    supabase/         → clientes: client.ts (navegador), server.ts (servidor), admin.ts (service role)
    categorias.ts, descuentos.ts, promo.ts, comprimir-imagen.ts → lógica de dominio
supabase/
  migrations/         → esquema versionado (fuente de verdad de la base)
  seed.sql            → datos de ejemplo SOLO para desarrollo local
  config.toml         → configuración del Supabase local
docs/db/              → schema.sql, erd.mermaid, flujos.mermaid
tests/                → E2E Playwright (specs/, fixtures/, helpers/, auth.setup.ts)
scripts/              → utilidades (ver "Scripts")
```

Las rutas entre paréntesis son *route groups* de Next.js: no aparecen en la URL.

## Roles y flujo de venta

Roles (enum `rol_usuario`): **admin**, **cajero**, **vendedor**.

| Rol | Puede |
|-----|-------|
| admin | Todo: catálogo, usuarios, métodos de pago, ajustes de stock, reportes |
| cajero | Cobrar y cancelar pedidos, métodos de pago, reportes |
| vendedor | Solo cargar pedidos desde el celular |

Flujo: vendedor carga pedido → estado `pendiente` con N° de orden correlativo por día → la caja lo ve por Realtime → el cajero elige método de pago (aplica recargo/descuento) → `cobrado` → un trigger descuenta stock y registra `movimientos_stock`. Cancelar un pedido cobrado revierte el stock por trigger. La página `/` redirige según el rol (`src/app/page.tsx`) y cada layout protege su zona con `requireRole`.

## Modelo de datos

Documentado en `docs/db/`: `schema.sql` (esquema completo con triggers y RLS), `erd.mermaid` y `flujos.mermaid`. Si hay diferencia, **las migraciones en `supabase/migrations/` mandan**. Tablas principales: `negocios`, `profiles`, `categorias` (árbol con `parent_id`), `productos`, `producto_variantes`, `metodos_pago`, `pedidos`, `pedido_items`, `movimientos_stock`, `combos`, `descuentos`. El stock está materializado en `productos`/`producto_variantes` y lo mantienen los triggers; `movimientos_stock` es la auditoría.

## Multi-tenant por `negocio_id` y RLS (no sacar)

Todas las tablas de datos tienen `negocio_id`. Las políticas RLS filtran con `fn_negocio_actual()` (el `negocio_id` del perfil logueado) y `fn_rol_actual()`, de modo que cada usuario solo ve y modifica los datos de su negocio, según su rol.

**No hay que eliminarlo** aunque hoy haya un solo negocio: (1) las RLS son la barrera de seguridad real de la base — el navegador habla directo con Supabase usando la clave anon; (2) las migraciones, los triggers y las funciones asumen la columna; (3) quitarlo exige reescribir políticas y datos sin beneficio, y deja la puerta abierta a fugas de datos. Reglas:

- Todo `insert` de una tabla de datos debe incluir `negocio_id` (las server actions lo toman de `requireRole()`).
- Toda tabla nueva con datos de negocio lleva `negocio_id`, RLS activada y políticas por `fn_negocio_actual()`.
- `SUPABASE_SERVICE_ROLE_KEY` bypasea RLS: usarla solo en servidor (`lib/supabase/admin.ts`, hoy para gestión de usuarios) y filtrando siempre por negocio a mano.
- Para dar de alta otro negocio no hay pantalla: se inserta en `negocios` por SQL y se crean sus usuarios con ese `negocio_id`.

## Convenciones del código

- TypeScript estricto; imports con alias `@/` (= `src/`).
- Mutaciones en *server actions* (`actions.ts` junto a cada página); lecturas en componentes de servidor con el cliente de `lib/supabase/server.ts`.
- Textos de la interfaz y comentarios en español; identificadores de tablas y columnas en español (`pedidos`, `precio_venta`). No renombrar identificadores existentes.
- Estilos con Tailwind; componentes compartidos en `src/components`.
- La lógica de precios, promos y descuentos vive en `src/lib`; reutilizarla en vez de duplicarla.
- Pensar siempre en móvil primero para `/vender`: pantallas simples y rápidas.

## Comandos

```bash
pnpm install          # dependencias
pnpm dev              # servidor de desarrollo (puerto 3000)
pnpm build            # build de producción
pnpm lint             # ESLint
pnpm exec tsc --noEmit  # chequeo de tipos
pnpm test             # E2E Playwright (puerto 3001) — SOLO contra Supabase local
pnpm test:setup-env   # genera .env.test.local desde `supabase status`
pnpm test:reset-db    # `supabase db reset`: migraciones + seed en la base LOCAL
```

Variables de entorno: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (ver `README.md`). Nunca commitear valores reales.

## Scripts

- `scripts/generate-test-env.mjs`: crea `.env.test.local` con las credenciales del Supabase local.
- `scripts/recomprimir-storage.mjs`: recomprime las imágenes del bucket `productos` (por defecto simula; `--apply` sobrescribe). Requiere `sharp` (`pnpm add -D sharp`) y variables en el shell. Hacer backup del bucket antes de usar `--apply`.

## Reglas para cambios seguros

1. **Migraciones:** nunca editar una migración existente (ya aplicada en la base real). Todo cambio de esquema es un archivo nuevo en `supabase/migrations/` con nombre `AAAAMMDDHHMMSS_descripcion.sql`; probarlo antes con `supabase db reset` en local.
2. **Datos:** cambios que borran o transforman datos existentes requieren backup previo y revisión.
3. **RLS y `negocio_id`:** no desactivar RLS ni saltear el filtro por negocio (ver sección multi-tenant).
4. **Secretos:** la `service_role` y los `.env*` no se commitean ni se exponen al cliente.
5. **Tests:** los E2E borran datos. Correrlos solo contra Supabase local, nunca contra el proyecto real.
6. **Antes de deployar:** `pnpm lint`, `pnpm exec tsc --noEmit` y `pnpm build` en verde; probar el flujo completo (cargar → cobrar → stock) en un entorno de prueba o *preview* de Vercel.
7. Mantener actualizados `docs/db/` y la documentación cuando cambie el esquema o el flujo.
