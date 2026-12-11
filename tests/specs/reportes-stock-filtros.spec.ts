import { test, expect } from '../fixtures'
import { crearCategoriaTest, crearProductoTest, limpiarDatosTest } from '../helpers/db'
import { createClient } from '@supabase/supabase-js'

let productoAId: number
let productoBId: number
let productoADetalle: string

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

type TipoManual = 'ingreso' | 'ajuste' | 'merma'

async function crearMovimientoTest(opts: {
  productoId: number
  tipo: TipoManual
  cantidad: number
  motivo: string
  createdAt?: string
}) {
  const { error } = await adminClient().from('movimientos_stock').insert({
    producto_id: opts.productoId,
    tipo: opts.tipo,
    cantidad: opts.cantidad,
    motivo: opts.motivo,
    created_at: opts.createdAt,
  })
  if (error) throw error
}

// Motivos únicos usados como anclas de texto para las aserciones (evita depender
// de conteo de filas, dado que la tabla puede incluir movimientos de otros specs).
const MOTIVO_INGRESO_A  = 'TEST-INGRESO-A'
const MOTIVO_MERMA_B    = 'TEST-MERMA-B'
const MOTIVO_AJUSTE_B   = 'TEST-AJUSTE-B'
const MOTIVO_RANGO_VIEJO = 'TEST-RANGO-VIEJO'
const MOTIVO_RANGO_NUEVO = 'TEST-RANGO-NUEVO'

const HOY = new Date().toISOString().split('T')[0]

test.beforeAll(async () => {
  const cat = await crearCategoriaTest('Stock Filtros Cat')
  const prodA = await crearProductoTest({
    codigo: 'STCKFA', detalle: 'Stock Filtro A',
    categoriaId: cat.id, precioVenta: 300, stock: 20,
  })
  const prodB = await crearProductoTest({
    codigo: 'STCKFB', detalle: 'Stock Filtro B',
    categoriaId: cat.id, precioVenta: 400, stock: 20,
  })
  productoAId = prodA.id
  productoBId = prodB.id
  productoADetalle = prodA.detalle

  // Producto A: solo movimientos de tipo "ingreso" (incluye los de rango de fechas)
  await crearMovimientoTest({ productoId: productoAId, tipo: 'ingreso', cantidad: 5, motivo: MOTIVO_INGRESO_A })
  await crearMovimientoTest({
    productoId: productoAId, tipo: 'ingreso', cantidad: 1, motivo: MOTIVO_RANGO_VIEJO,
    createdAt: '2020-01-15T12:00:00.000Z',
  })
  await crearMovimientoTest({
    productoId: productoAId, tipo: 'ingreso', cantidad: 1, motivo: MOTIVO_RANGO_NUEVO,
    createdAt: `${HOY}T12:00:00.000Z`,
  })

  // Producto B: movimientos de tipo "merma" y "ajuste" — nunca "ingreso"
  await crearMovimientoTest({ productoId: productoBId, tipo: 'merma', cantidad: -2, motivo: MOTIVO_MERMA_B })
  await crearMovimientoTest({ productoId: productoBId, tipo: 'ajuste', cantidad: -1, motivo: MOTIVO_AJUSTE_B })
})

test.afterAll(async () => limpiarDatosTest())

test.describe('Reportes de stock — filtros y export', () => {
  test('filtro por tipo muestra solo movimientos de ese tipo', async ({ adminPage: page }) => {
    await page.goto('/stock')
    // Orden en el DOM (StockFilterBar.tsx): 1er <select> = tipo, 2do = producto
    await page.locator('select').nth(0).selectOption('ingreso')
    await expect(page).toHaveURL(/tipo=ingreso/, { timeout: 5_000 })

    await expect(page.getByText(MOTIVO_INGRESO_A, { exact: true })).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText(MOTIVO_MERMA_B,  { exact: true })).not.toBeVisible()
    await expect(page.getByText(MOTIVO_AJUSTE_B, { exact: true })).not.toBeVisible()
  })

  test('filtro por producto muestra solo movimientos de ese producto', async ({ adminPage: page }) => {
    await page.goto('/stock')
    await page.locator('select').nth(1).selectOption({ label: productoADetalle })
    await expect(page).toHaveURL(new RegExp(`producto_id=${productoAId}`), { timeout: 5_000 })

    await expect(page.getByText(MOTIVO_INGRESO_A, { exact: true })).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText(MOTIVO_MERMA_B,  { exact: true })).not.toBeVisible()
    await expect(page.getByText(MOTIVO_AJUSTE_B, { exact: true })).not.toBeVisible()
  })

  test('filtro por rango de fechas (querystring directo) acota a movimientos dentro del rango', async ({ adminPage: page }) => {
    await page.goto(`/stock?desde=${HOY}&hasta=${HOY}`)
    await expect(page.getByText(MOTIVO_RANGO_NUEVO, { exact: true })).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText(MOTIVO_RANGO_VIEJO, { exact: true })).not.toBeVisible()
  })

  test('export dispara descarga de Excel y PDF cuando hay filas', async ({ adminPage: page }) => {
    await page.goto(`/stock?producto_id=${productoAId}&tipo=ingreso`)
    await expect(page.getByText(MOTIVO_INGRESO_A, { exact: true })).toBeVisible({ timeout: 5_000 })

    const [downloadXlsx] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Excel' }).click(),
    ])
    expect(downloadXlsx.suggestedFilename()).toBe('movimientos_stock.xlsx')

    const [downloadPdf] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'PDF' }).click(),
    ])
    expect(downloadPdf.suggestedFilename()).toBe('movimientos_stock.pdf')
  })

  test('sin resultados para el filtro → no se muestran los botones de export', async ({ adminPage: page }) => {
    // Producto A nunca tuvo un movimiento de tipo "merma"
    await page.goto(`/stock?producto_id=${productoAId}&tipo=merma`)
    await expect(page.getByText('Sin movimientos registrados')).toBeVisible({ timeout: 5_000 })
    await expect(page.getByRole('button', { name: 'Excel' })).not.toBeVisible()
    await expect(page.getByRole('button', { name: 'PDF' })).not.toBeVisible()
  })

  test('vendedor no puede acceder a /stock', async ({ vendedorPage: page }) => {
    await page.goto('/stock')
    await expect(page).not.toHaveURL('/stock', { timeout: 8_000 })
  })
})
