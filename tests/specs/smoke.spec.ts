/**
 * Flujo E2E crítico de punta a punta:
 * vendedor arma pedido → cajero cobra → stock decrementado → cancela → stock revertido
 */
import { test, expect } from '../fixtures'
import { type Page } from '@playwright/test'
import { crearCategoriaTest, crearProductoTest, limpiarDatosTest } from '../helpers/db'
import { createClient } from '@supabase/supabase-js'

let productoId: number
const STOCK_INICIAL = 10

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

async function getStock(): Promise<number> {
  const { data } = await adminClient()
    .from('productos').select('stock').eq('id', productoId).single()
  return data?.stock ?? -1
}

const pendientesButtons = (page: Page) =>
  page.locator('div.rounded-2xl')
    .filter({ has: page.locator('h2', { hasText: 'Pendientes' }) })
    .locator('button')

const cobroPanel = (page: Page) =>
  page.locator('div.fixed.inset-0').filter({ has: page.locator('text=Método de pago') })

test.beforeAll(async () => {
  const cat  = await crearCategoriaTest('Smoke Categoria')
  const prod = await crearProductoTest({
    codigo:      'SMOKE01',
    detalle:     'Producto Smoke Test',
    categoriaId: cat.id,
    precioVenta: 1000,
    stock:       STOCK_INICIAL,
  })
  productoId = prod.id
})

test.afterAll(async () => limpiarDatosTest())

test('smoke: vendedor carga pedido → cajero cobra → stock descontado → cancela → stock revertido',
  async ({ vendedorPage, cajeroPage }) => {
    // 1. Vendedor busca el producto y crea el pedido
    await vendedorPage.goto('/vender')
    await vendedorPage.fill('input[placeholder*="buscar"]', '[TEST] Producto Smoke Test')
    await vendedorPage.getByText('[TEST] Producto Smoke Test').click()
    await vendedorPage.getByRole('button', { name: /ver pedido/ }).click()
    await vendedorPage.getByRole('button', { name: 'Enviar pedido' }).click()
    await expect(vendedorPage.getByText('N° de orden')).toBeVisible({ timeout: 10_000 })

    // 2. Cajero ve el pedido en Pendientes
    await cajeroPage.goto('/caja')
    await expect(pendientesButtons(cajeroPage).first()).toBeVisible({ timeout: 12_000 })

    // 3. Cajero cobra con Efectivo
    const stockAntes = await getStock()
    await pendientesButtons(cajeroPage).first().click()
    await cobroPanel(cajeroPage).getByRole('button', { name: /Efectivo/ }).click()
    await cobroPanel(cajeroPage).getByRole('button', { name: /Cobrar/ }).click()
    await expect(cobroPanel(cajeroPage)).not.toBeVisible({ timeout: 10_000 })
    expect(await getStock()).toBe(stockAntes - 1)

    // 4. Cajero cancela el cobro → stock revertido
    const cobradosButtons = cajeroPage.locator('div.rounded-2xl')
      .filter({ has: cajeroPage.locator('h2', { hasText: 'Cobrados' }) })
      .locator('button')
    await cobradosButtons.first().click({ timeout: 5_000 })
    await cajeroPage.getByRole('button', { name: 'Cancelar este cobro' }).click()
    await cajeroPage.getByRole('button', { name: 'Confirmar' }).click()
    await cajeroPage.waitForTimeout(1_500)
    expect(await getStock()).toBe(stockAntes)
  }
)
