import { test, expect } from '../fixtures'
import { type Page } from '@playwright/test'
import { crearCategoriaTest, crearProductoTest, limpiarDatosTest } from '../helpers/db'
import { createClient } from '@supabase/supabase-js'

let productoId: number
const PRECIO = 1000
const STOCK_INICIAL = 20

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

// Cancela todos los pedidos pendientes del producto de test vía DB (sin afectar stock)
async function cancelarPendientesTest() {
  const db = adminClient()
  const { data: items } = await db
    .from('pedido_items').select('pedido_id').eq('producto_id', productoId)
  if (!items?.length) return
  const ids = [...new Set(items.map((i) => i.pedido_id as string))]
  await db.from('pedidos').update({ estado: 'cancelado' })
    .in('id', ids).eq('estado', 'pendiente')
}

async function crearPedidoViaVendedor(page: Page) {
  await page.goto('/vender')
  // Placeholder real del buscador (minúscula): "buscar por código, nombre, categoría..."
  await page.fill('input[placeholder*="buscar"]', '[TEST] Caja Test Prod')
  // ProductCard es un <button> — click directo agrega al carrito (no hay botón "Agregar" separado)
  await page.getByText('[TEST] Caja Test Prod').click()
  // Abrir CartPill para ver el carrito
  await page.getByRole('button', { name: /ver pedido/ }).click()
  await page.getByRole('button', { name: 'Enviar pedido' }).click()
  await expect(page.getByText('N° de orden')).toBeVisible({ timeout: 10_000 })
}

// PedidoCard renderiza como <button> dentro de cada KanbanColumn (bg-zinc-900 rounded-2xl)
// La columna Pendientes se identifica por su <h2>; los botones dentro son las cards
const pendientesButtons = (page: Page) =>
  page.locator('div.rounded-2xl')
    .filter({ has: page.locator('h2', { hasText: 'Pendientes' }) })
    .locator('button')

const cobradosButtons = (page: Page) =>
  page.locator('div.rounded-2xl')
    .filter({ has: page.locator('h2', { hasText: 'Cobrados' }) })
    .locator('button')

// CobroPanel es el overlay fixed — se identifica por el texto "Método de pago" que solo él tiene
const cobroPanel = (page: Page) =>
  page.locator('div.fixed.inset-0').filter({ has: page.locator('text=Método de pago') })

test.beforeAll(async () => {
  const cat = await crearCategoriaTest('Caja Test Cat')
  const prod = await crearProductoTest({
    codigo: 'CAJA01', detalle: 'Caja Test Prod',
    categoriaId: cat.id, precioVenta: PRECIO, stock: STOCK_INICIAL,
  })
  productoId = prod.id
})

// Limpia pedidos pendientes del test anterior para que cada test empiece con estado fresco
test.beforeEach(async () => {
  await cancelarPendientesTest()
})

test.afterAll(async () => limpiarDatosTest())

test.describe('Caja — cobro de pedidos', () => {
  test('pedido pendiente aparece en la columna Pendientes', async ({ vendedorPage, cajeroPage }) => {
    await crearPedidoViaVendedor(vendedorPage)
    await cajeroPage.goto('/caja')
    // Espera a que aparezca al menos una PedidoCard en la columna Pendientes
    await expect(pendientesButtons(cajeroPage).first()).toBeVisible({ timeout: 12_000 })
  })

  test('cobrar con Efectivo descuenta stock en 1', async ({ vendedorPage, cajeroPage }) => {
    const stockAntes = await getStock()
    await crearPedidoViaVendedor(vendedorPage)
    await cajeroPage.goto('/caja')
    // Click en PedidoCard → abre CobroPanel
    await pendientesButtons(cajeroPage).first().click({ timeout: 12_000 })
    // Scopear al overlay del CobroPanel para evitar matchear badges de cards cobradas
    await cobroPanel(cajeroPage).getByRole('button', { name: /Efectivo/ }).click()
    await cobroPanel(cajeroPage).getByRole('button', { name: /Cobrar/ }).click()
    // Esperar que el panel cierre confirma que el server action (y el trigger de stock) completaron
    await expect(cobroPanel(cajeroPage)).not.toBeVisible({ timeout: 10_000 })
    expect(await getStock()).toBe(stockAntes - 1)
  })

  test('total con Crédito (+15%) se refleja en el botón Cobrar', async ({ vendedorPage, cajeroPage }) => {
    await crearPedidoViaVendedor(vendedorPage)
    await cajeroPage.goto('/caja')
    await pendientesButtons(cajeroPage).first().click({ timeout: 12_000 })
    await cobroPanel(cajeroPage).getByRole('button', { name: /Crédito/ }).click()
    // 1000 * 1.15 = 1150 → CobroPanel muestra "Cobrar $1.150,00"
    await expect(cobroPanel(cajeroPage).getByRole('button', { name: /Cobrar/ }))
      .toContainText('1.150', { timeout: 3_000 })
  })

  test('cancelar pedido pendiente no descuenta stock', async ({ vendedorPage, cajeroPage }) => {
    const stockAntes = await getStock()
    await crearPedidoViaVendedor(vendedorPage)
    await cajeroPage.goto('/caja')
    // Click en PedidoCard → abre CobroPanel
    await pendientesButtons(cajeroPage).first().click({ timeout: 12_000 })
    // "Cancelar" abre el sub-form de cancelación dentro del CobroPanel
    await cobroPanel(cajeroPage).getByRole('button', { name: 'Cancelar' }).click()
    await cobroPanel(cajeroPage).getByRole('button', { name: 'Confirmar cancelación' }).click()
    // Panel cierra → confirma que la cancelación se procesó
    await expect(cobroPanel(cajeroPage)).not.toBeVisible({ timeout: 10_000 })
    expect(await getStock()).toBe(stockAntes)
  })

  test('cancelar cobrado revierte stock', async ({ vendedorPage, cajeroPage }) => {
    const stockAntes = await getStock()
    await crearPedidoViaVendedor(vendedorPage)
    await cajeroPage.goto('/caja')
    // Cobrar el pedido
    await pendientesButtons(cajeroPage).first().click({ timeout: 12_000 })
    await cobroPanel(cajeroPage).getByRole('button', { name: /Efectivo/ }).click()
    await cobroPanel(cajeroPage).getByRole('button', { name: /Cobrar/ }).click()
    // Esperar que CobroPanel cierre confirma que el server action completó
    await expect(cobroPanel(cajeroPage)).not.toBeVisible({ timeout: 10_000 })
    // El pedido pasó a la columna Cobrados (prepended) → click abre CancelCobradoPanel
    await cobradosButtons(cajeroPage).first().click({ timeout: 5_000 })
    // CancelCobradoPanel tiene 2 pasos: confirmar intención + confirmar acción
    await cajeroPage.getByRole('button', { name: 'Cancelar este cobro' }).click()
    await cajeroPage.getByRole('button', { name: 'Confirmar' }).click()
    await cajeroPage.waitForTimeout(1_500)
    expect(await getStock()).toBe(stockAntes)
  })
})
