# Stock Ferias — Sistema de ventas para feria

Sistema web de punto de venta para un emprendimiento de librería y papelería que vende en ferias. Permite cargar pedidos desde varios celulares a la vez, cobrarlos en una PC de caja y descontar el stock automáticamente.

## Qué hace

- **Vendedor (celular):** arma el pedido navegando por categorías o buscando por texto, y lo envía. El sistema le asigna un número de orden correlativo del día.
- **Cajero (PC):** ve los pedidos pendientes en tiempo real, elige el método de pago, cobra y, si hace falta, cancela. Al cobrar se descuenta el stock; al cancelar un pedido cobrado se revierte.
- **Admin:** gestiona productos, variantes, categorías, combos, descuentos, usuarios, métodos de pago y ajustes de stock, y consulta los reportes.
- **Reportes:** dashboard del día, ventas por período, por vendedor y por categoría, stock actual y movimientos, con exportación a Excel y PDF.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS v4
- Supabase: PostgreSQL, Auth, Realtime y Storage
- Playwright para los tests E2E
- Hosting: Vercel

## Requisitos

- Node.js 20 o superior
- [pnpm](https://pnpm.io) (el repo fija la versión en `packageManager`; con `corepack enable` se usa automáticamente)
- Una cuenta de [Supabase](https://supabase.com) y otra de [Vercel](https://vercel.com)
- Docker y la [CLI de Supabase](https://supabase.com/docs/guides/local-development) solo si quieres correr Supabase en tu máquina o los tests E2E

## Variables de entorno

Crea un archivo `.env.local` en la raíz con estas variables (los valores están en tu proyecto Supabase, en *Project Settings → API*):

| Variable | Descripción |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública (anon / publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta de servicio. Solo servidor: nunca va al navegador ni se commitea |

Los archivos `.env*` están en `.gitignore`.

## Levantar el proyecto en local

```bash
pnpm install
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). Otros comandos: `pnpm build`, `pnpm start`, `pnpm lint`.

## Configurar un proyecto Supabase nuevo

1. Crea el proyecto en Supabase.
2. Aplica las migraciones de `supabase/migrations/` en orden cronológico. Con la CLI:
   ```bash
   supabase login
   supabase link --project-ref <ID_DEL_PROYECTO>
   supabase db push
   ```
   (alternativa: pegar cada archivo en el *SQL Editor* de Supabase, en orden de nombre).
3. Las migraciones crean el negocio `Demo` (id 1). Puedes renombrarlo desde el SQL Editor: `update negocios set nombre = 'Stock Ferias' where id = 1;`
4. Crea el bucket de Storage **`productos`** (público) para las fotos de productos.
5. Crea el primer usuario admin: en *Authentication → Users* agrega un usuario con email y contraseña, y luego en el SQL Editor:
   ```sql
   insert into public.profiles (id, nombre, email, rol, negocio_id)
   values ('<UUID_DEL_USUARIO_AUTH>', 'Nombre', 'email@ejemplo.com', 'admin', 1);
   ```
   Los demás usuarios (cajeros, vendedores) se crean desde la pantalla *Usuarios* de la app.
6. El `supabase/seed.sql` es solo para desarrollo local (`supabase db reset`); **no** se aplica en producción.

## Deploy en Vercel

1. Sube el repositorio a GitHub (o GitLab/Bitbucket) e impórtalo en Vercel (*Add New → Project*).
2. Framework: Next.js (se detecta solo). Comando de instalación: `pnpm install`.
3. En *Settings → Environment Variables* carga las tres variables de la sección anterior.
4. Deploy. Antes de usarlo en una feria, entra con cada rol y prueba un pedido completo (cargar → cobrar → ver el stock).

## Evitar que Supabase pause el proyecto (plan gratuito)

Supabase pausa los proyectos gratuitos tras una semana sin actividad. El workflow `.github/workflows/supabase-keepalive.yml` hace consultas de solo lectura dos veces por día para evitarlo (reduce el riesgo, no lo garantiza; con el plan Pro no hace falta).

Para activarlo, en GitHub ve a *Settings → Secrets and variables → Actions* del repositorio y crea dos *repository secrets*:

| Secret | Valor |
|--------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | La misma URL del proyecto que usa Vercel |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | La misma clave pública que usa Vercel |

Si tu repositorio es un fork, GitHub deja los workflows apagados: actívalos en la pestaña *Actions* (*I understand my workflows, go ahead and enable them*) y, si aparece deshabilitado, en *Supabase keep-alive → Enable workflow*. Pruébalo desde *Actions → Supabase keep-alive → Run workflow*. GitHub también apaga los workflows programados de un repositorio público tras 60 días sin commits: si eso pasa, vuelve a activarlo desde la misma pantalla. Si una ejecución falla, GitHub envía un email al dueño del repositorio: revisa que el proyecto no esté pausado (*Restore project* en el panel de Supabase). Nunca cargues ahí la `SUPABASE_SERVICE_ROLE_KEY`: no hace falta.

## Tests E2E (Playwright)

Corren contra un Supabase **local**, nunca contra producción: borran y crean datos.

```bash
supabase start        # levanta el stack local (requiere Docker)
pnpm test:setup-env   # genera .env.test.local con las credenciales locales
pnpm test:reset-db    # aplica migraciones y seed
pnpm test             # corre los tests (el servidor de test usa el puerto 3001)
```

## Documentación para el negocio

- [`docs/ENTREGA.md`](docs/ENTREGA.md): qué se entrega, cuentas necesarias, migración de datos, costos y checklist antes de la primera feria.
- [`docs/MANUAL_DE_USO.md`](docs/MANUAL_DE_USO.md): uso diario por rol (vendedor, cajero, administrador).

## Documentación para desarrollo

- [`AGENTS.md`](AGENTS.md): arquitectura, convenciones y reglas para cambios seguros (también para asistentes de IA).
- `docs/db/`: esquema completo (`schema.sql`), diagrama entidad-relación (`erd.mermaid`) y flujos (`flujos.mermaid`).
