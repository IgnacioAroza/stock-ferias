import { test, expect } from '@playwright/test'

// Tests de control de acceso — usan storageState guardado en setup.
// DEBEN correr antes de z_auth_fresh.spec.ts (que hace login fresco con
// signOut({scope:'others'}), lo que invalidaría estas sesiones guardadas).

test.describe('Auth — control de acceso por rol', () => {
  test('cajero no puede acceder a /admin/productos', async ({ browser }) => {
    const ctx  = await browser.newContext({ storageState: 'tests/.auth/cajero.json' })
    const page = await ctx.newPage()
    await page.goto('/admin/productos')
    await expect(page).not.toHaveURL('/admin/productos', { timeout: 8_000 })
    await ctx.close()
  })

  test('vendedor no puede acceder a /caja', async ({ browser }) => {
    const ctx  = await browser.newContext({ storageState: 'tests/.auth/vendedor.json' })
    const page = await ctx.newPage()
    await page.goto('/caja')
    await expect(page).not.toHaveURL('/caja', { timeout: 8_000 })
    await ctx.close()
  })

  test('vendedor no puede acceder a /admin', async ({ browser }) => {
    const ctx  = await browser.newContext({ storageState: 'tests/.auth/vendedor.json' })
    const page = await ctx.newPage()
    await page.goto('/admin')
    await expect(page).not.toHaveURL('/admin', { timeout: 8_000 })
    await ctx.close()
  })

  test('admin puede acceder a /admin/productos', async ({ browser }) => {
    const ctx  = await browser.newContext({ storageState: 'tests/.auth/admin.json' })
    const page = await ctx.newPage()
    await page.goto('/admin/productos')
    await expect(page).toHaveURL('/admin/productos', { timeout: 10_000 })
    await ctx.close()
  })
})
