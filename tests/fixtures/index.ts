// `use` es el callback de los fixtures de Playwright, no un hook de React
/* eslint-disable react-hooks/rules-of-hooks */
import { test as base, type Page } from '@playwright/test'
import path from 'path'

type AuthFixtures = {
  adminPage: Page
  cajeroPage: Page
  vendedorPage: Page
}

export const test = base.extend<AuthFixtures>({
  adminPage: async ({ browser }, use) => {
    const ctx  = await browser.newContext({ storageState: path.join('tests', '.auth', 'admin.json') })
    const page = await ctx.newPage()
    await use(page)
    await ctx.close()
  },

  cajeroPage: async ({ browser }, use) => {
    const ctx  = await browser.newContext({ storageState: path.join('tests', '.auth', 'cajero.json') })
    const page = await ctx.newPage()
    await use(page)
    await ctx.close()
  },

  vendedorPage: async ({ browser }, use) => {
    const ctx  = await browser.newContext({ storageState: path.join('tests', '.auth', 'vendedor.json') })
    const page = await ctx.newPage()
    await use(page)
    await ctx.close()
  },
})

export { expect } from '@playwright/test'
