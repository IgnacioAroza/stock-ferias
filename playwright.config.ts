import { defineConfig, devices } from '@playwright/test'
import dotenv from 'dotenv'
import path from 'path'

// Carga .env.test.local antes de configurar webServer
dotenv.config({ path: path.resolve(process.cwd(), '.env.test.local') })

const TEST_PORT = 3001
const BASE_URL  = `http://localhost:${TEST_PORT}`

export default defineConfig({
  testDir: './tests/specs',
  fullyParallel: false,   // BD compartida entre tests — ejecutar secuencial
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
  },

  projects: [
    // 1. Setup: crea los storage states de auth por rol
    {
      name: 'setup',
      testDir: './tests',
      testMatch: /auth\.setup\.ts/,
    },
    // 2. Tests: dependen del setup
    {
      name: 'tests',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Servidor Next.js dedicado para tests (puerto 3001 → no conflicta con dev en 3000)
  webServer: {
    command: `pnpm exec next dev -p ${TEST_PORT}`,
    url: BASE_URL,
    reuseExistingServer: true,   // Si ya corre en 3001, lo reutiliza
    timeout: 90_000,
    env: {
      // Inyecta credenciales del Supabase local (leídas de .env.test.local)
      // Next.js no overridea process.env con los archivos .env, así que estos ganan
      NEXT_PUBLIC_SUPABASE_URL:     process.env.NEXT_PUBLIC_SUPABASE_URL     ?? '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
      SUPABASE_SERVICE_ROLE_KEY:    process.env.SUPABASE_SERVICE_ROLE_KEY    ?? '',
    },
  },
})
