import { test, expect } from '@playwright/test'

// Tests de login fresco — van en un archivo separado que corre AL FINAL (z_ prefix).
// El login action llama signOut({scope:'others'}) que revoca sesiones previas del mismo usuario.
// Si estos tests corrieran antes que caja/pdv/etc, invalidarían los storageState guardados.

test.describe('Auth — login y redirecciones por rol', () => {
  test('admin: login correcto → redirige a /dashboard', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#usuario', 'test_admin')
    await page.fill('#password', 'testpass123')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 })
  })

  test('cajero: login correcto → redirige a /dashboard', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#usuario', 'test_cajero')
    await page.fill('#password', 'testpass123')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 })
  })

  test('vendedor: login correcto → redirige a /vender', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#usuario', 'test_vendedor')
    await page.fill('#password', 'testpass123')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL(/\/vender/, { timeout: 10_000 })
  })

  test('credenciales incorrectas → muestra error', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#usuario', 'no_existe')
    await page.fill('#password', 'wrongpass')
    await page.click('button[type="submit"]')
    await expect(page.locator('text=Usuario o contraseña incorrectos')).toBeVisible({ timeout: 8_000 })
    await expect(page).toHaveURL('/login')
  })

  test('usuario sin sesión redirige a /login al acceder a ruta protegida', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL('/login', { timeout: 8_000 })
  })
})
