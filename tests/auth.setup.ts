import { test as setup } from '@playwright/test'
import path from 'path'

const ADMIN_FILE      = path.join('tests', '.auth', 'admin.json')
const CAJERO_FILE     = path.join('tests', '.auth', 'cajero.json')
const VENDEDOR_FILE   = path.join('tests', '.auth', 'vendedor.json')

async function loginAndSave(
  page: Parameters<Parameters<typeof setup>[1]>[0],
  usuario: string,
  destFile: string,
  password: string,
) {
  await page.goto('/login')
  await page.fill('#usuario', usuario)
  await page.fill('#password', password)
  await page.click('button[type="submit"]')
  // Espera redirect al dashboard, PdV o admin.
  // waitUntil:'commit' resuelve en cuanto la URL cambia (sin esperar el load completo).
  await page.waitForURL(/\/(dashboard|vender|caja|admin)/, { timeout: 30_000, waitUntil: 'commit' })
  await page.context().storageState({ path: destFile })
}

setup('guardar estado admin',    async ({ page }) => loginAndSave(page, 'test_admin',    ADMIN_FILE,    'testpass123'))
setup('guardar estado cajero',   async ({ page }) => loginAndSave(page, 'test_cajero',   CAJERO_FILE,   'testpass123'))
setup('guardar estado vendedor', async ({ page }) => loginAndSave(page, 'test_vendedor', VENDEDOR_FILE, 'testpass123'))
