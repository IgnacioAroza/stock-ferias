#!/usr/bin/env node
// Genera .env.test.local con las credenciales del Supabase local.
// Ejecutar después de `supabase start`: pnpm test:setup-env

import { execSync } from 'child_process'
import { writeFileSync } from 'fs'
import { resolve } from 'path'

const raw = execSync('npx supabase status --output json', { encoding: 'utf8', cwd: process.cwd() })

// La CLI puede imprimir avisos antes del JSON; extraer solo el bloque { ... }
const jsonStr = raw.slice(raw.indexOf('{'))
const status = JSON.parse(jsonStr)

const url        = status.API_URL
const anonKey    = status.ANON_KEY
const serviceKey = status.SERVICE_ROLE_KEY
const dbUrl      = status.DB_URL

if (!url || !anonKey || !serviceKey) {
  console.error('Error: faltan claves en supabase status --output json')
  process.exit(1)
}

const content = `# Local Supabase — generado por scripts/generate-test-env.mjs
# No commitear este archivo (ver .gitignore)
NEXT_PUBLIC_SUPABASE_URL=${url}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${anonKey}
SUPABASE_SERVICE_ROLE_KEY=${serviceKey}
TEST_DB_URL=${dbUrl}
`

const dest = resolve(process.cwd(), '.env.test.local')
writeFileSync(dest, content)
console.log(`✓ ${dest} generado`)
console.log(`  URL:          ${url}`)
console.log(`  anon key:     ${anonKey.slice(0, 40)}...`)
console.log(`  service_role: ${serviceKey.slice(0, 40)}...`)
