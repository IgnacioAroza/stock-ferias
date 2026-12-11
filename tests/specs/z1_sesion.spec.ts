import { test, expect } from '../fixtures'
import path from 'path'

const COOKIE_NAME = 'last_active'
const SESSION_DAYS = 3
const MS_PER_DAY   = 24 * 60 * 60 * 1000
const AUTH_ADMIN   = path.join('tests', '.auth', 'admin.json')

function lastActiveCookie(daysAgo: number) {
  return {
    name: COOKIE_NAME,
    value: String(Date.now() - daysAgo * MS_PER_DAY),
    domain: 'localhost',
    path: '/',
    httpOnly: true,
    sameSite: 'Lax' as const,
  }
}

test.describe('Sesión — expiración por inactividad', () => {

  test('visita actualiza la cookie last_active', async ({ adminPage: page }) => {
    await page.goto('/dashboard')
    const cookies = await page.context().cookies()
    const cookie = cookies.find(c => c.name === COOKIE_NAME)
    expect(cookie).toBeDefined()
    // La cookie debe tener menos de 5 segundos de antigüedad
    expect(Date.now() - Number(cookie!.value)).toBeLessThan(5_000)
  })

  test('sesión reciente (1 día) permite el acceso', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_ADMIN })
    await ctx.addCookies([lastActiveCookie(1)])
    const page = await ctx.newPage()
    await page.goto('/dashboard')
    await expect(page).toHaveURL('/dashboard', { timeout: 8_000 })
    await ctx.close()
  })

  test('sesión expirada (4 días) redirige al login', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_ADMIN })
    await ctx.addCookies([lastActiveCookie(4)])
    const page = await ctx.newPage()
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/, { timeout: 8_000 })
    await ctx.close()
  })

  test('exactamente en el límite (3 días) redirige al login', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: AUTH_ADMIN })
    await ctx.addCookies([lastActiveCookie(SESSION_DAYS)])
    const page = await ctx.newPage()
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/, { timeout: 8_000 })
    await ctx.close()
  })

})
