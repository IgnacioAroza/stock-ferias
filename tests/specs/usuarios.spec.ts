import { test, expect } from '../fixtures'
import { createClient } from '@supabase/supabase-js'

const NOMBRE_TEST = '[TEST] Playwright User'
const USUARIO_TEST = 'e2e_playwright_u'
const EMAIL_TEST   = `${USUARIO_TEST}@stockferias.local`

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

async function limpiarUsuarioTest() {
  const client = adminClient()
  const { data } = await client.auth.admin.listUsers()
  const user = data?.users.find(u => u.email === EMAIL_TEST)
  if (user) await client.auth.admin.deleteUser(user.id)
}

const nuevoModal = (page: Parameters<Parameters<typeof test>[1]>[0]['adminPage']) =>
  page.locator('div.fixed.inset-0.z-50')

test.beforeAll(async () => limpiarUsuarioTest())
test.afterAll(async  () => limpiarUsuarioTest())

test.describe('Gestión de Usuarios (solo admin)', () => {
  test('lista de usuarios visible para admin', async ({ adminPage: page }) => {
    await page.goto('/admin/usuarios')
    // "Admin Test" aparece también en la sidebar — scopear al main para evitar strict mode violation
    await expect(page.locator('main').getByText('Admin Test')).toBeVisible({ timeout: 8_000 })
    // El botón de crear debe estar visible
    await expect(page.getByRole('button', { name: '+ Nuevo usuario' })).toBeVisible()
  })

  test('crear nuevo usuario vendedor', async ({ adminPage: page }) => {
    await page.goto('/admin/usuarios')
    await page.getByRole('button', { name: '+ Nuevo usuario' }).click()
    const modal = nuevoModal(page)
    await expect(modal).toBeVisible({ timeout: 3_000 })

    // Inputs son React controlled — sin atributo name, usar placeholder
    await modal.getByPlaceholder('ej: María García').fill(NOMBRE_TEST)
    await modal.getByPlaceholder('ej: maria').fill(USUARIO_TEST)
    await modal.locator('input[type="password"]').fill('testpass456')
    // Rol: "Vendedor" por defecto, no cambiar

    await modal.getByRole('button', { name: 'Crear usuario' }).click()
    await expect(modal).not.toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(NOMBRE_TEST)).toBeVisible({ timeout: 8_000 })
  })

  test('desactivar y reactivar usuario', async ({ adminPage: page }) => {
    await page.goto('/admin/usuarios')
    const fila = page.locator('div.rounded-xl').filter({ hasText: NOMBRE_TEST })
    // RowActions (components/RowActions.tsx) nombra el botón por `title`, no `aria-label`
    // — el nombre accesible que expone Playwright es el mismo texto ("Desactivar"/"Activar").
    // exact:true es necesario para "Activar": por default getByRole hace match por
    // substring, y "Desactivar" CONTIENE la palabra "activar".
    await fila.getByRole('button', { name: 'Desactivar', exact: true }).click()
    // El filtro por defecto es "Activos" y oculta la fila entera al desactivarla
    // (usuariosFiltrados filtra por estadoFiltro — ver UsuariosList.tsx) — cambiar a
    // "Todos" para poder ver el botón "Activar" sin que la fila desaparezca.
    await page.getByRole('button', { name: 'Activos' }).click()
    await page.getByRole('button', { name: 'Todos' }).click()
    await expect(fila.getByRole('button', { name: 'Activar', exact: true })).toBeVisible({ timeout: 5_000 })
    // Reactivar
    await fila.getByRole('button', { name: 'Activar', exact: true }).click()
    await expect(fila.getByRole('button', { name: 'Desactivar', exact: true })).toBeVisible({ timeout: 5_000 })
  })

  test('cajero no puede acceder a /admin/usuarios', async ({ cajeroPage: page }) => {
    await page.goto('/admin/usuarios')
    await expect(page).not.toHaveURL('/admin/usuarios', { timeout: 8_000 })
  })
})
