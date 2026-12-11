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

// StockModal: overlay fixed identificado por tener un <select> (el selector de producto)
// Los botones de la página (+Ingreso, +ajuste, +merma) son: "+ Ingreso", "+ ajuste", "+ merma"
const stockModal = (page: Page) =>
  page.locator('div.fixed.inset-0.z-50').filter({ has: page.locator('select') })

async function abrirYSeleccionarProducto(page: Page, boton: string) {
  await page.getByRole('button', { name: boton }).click()
  const modal = stockModal(page)
  await expect(modal).toBeVisible({ timeout: 3_000 })
  // Producto seleccionado vía <select>, no buscador de texto
  await modal.locator('select').selectOption({ label: '[TEST] Stock Test Prod' })
  return modal
}

test.beforeAll(async () => {
  const cat = await crearCategoriaTest('Stock Test Cat')
  const prod = await crearProductoTest({
    codigo: 'STCK01', detalle: 'Stock Test Prod',
    categoriaId: cat.id, precioVenta: 500, stock: STOCK_INICIAL,
  })
  productoId = prod.id
})

test.afterAll(async () => limpiarDatosTest())

test.describe('Movimientos de stock', () => {
  test('ingreso de mercadería suma stock', async ({ adminPage: page }) => {
    const antes = await getStock()
    await page.goto('/stock')
    const modal = await abrirYSeleccionarProducto(page, '+ Ingreso')
    await modal.locator('input[type="number"]').fill('5')
    await modal.getByRole('button', { name: 'Registrar' }).click()
    // Modal cierra una vez que el server action completó
    await expect(stockModal(page)).not.toBeVisible({ timeout: 5_000 })
    expect(await getStock()).toBe(antes + 5)
  })

  test('merma resta stock', async ({ adminPage: page }) => {
    const antes = await getStock()
    await page.goto('/stock')
    const modal = await abrirYSeleccionarProducto(page, '+ merma')
    await modal.locator('input[type="number"]').fill('2')
    await modal.getByRole('button', { name: 'Registrar' }).click()
    await expect(stockModal(page)).not.toBeVisible({ timeout: 5_000 })
    expect(await getStock()).toBe(antes - 2)
  })

  test('ajuste registra el motivo en el historial', async ({ adminPage: page }) => {
    await page.goto('/stock')
    const modal = await abrirYSeleccionarProducto(page, '+ ajuste')
    await modal.locator('input[type="number"]').fill('3')
    // Motivo es input[type="text"], no textarea
    await modal.locator('input[type="text"]').fill('Ajuste de test')
    await modal.getByRole('button', { name: 'Registrar' }).click()
    await expect(stockModal(page)).not.toBeVisible({ timeout: 5_000 })
    // router.refresh() recarga la tabla con el nuevo movimiento
    await expect(page.getByText('Ajuste de test')).toBeVisible({ timeout: 5_000 })
  })

  test('historial muestra los tipos de movimiento anteriores', async ({ adminPage: page }) => {
    await page.goto('/stock')
    // Los tests previos insertaron ingreso, merma y ajuste — exact:true para no matchear el subtítulo ni los botones
    await expect(page.getByText('ingreso', { exact: true })).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText('merma',   { exact: true })).toBeVisible({ timeout: 3_000 })
    await expect(page.getByText('ajuste',  { exact: true })).toBeVisible({ timeout: 3_000 })
  })
})
