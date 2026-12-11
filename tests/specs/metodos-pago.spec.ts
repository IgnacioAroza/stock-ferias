import { test, expect } from '../fixtures'
import { NEGOCIO_TEST } from '../helpers/db'

// Ambos modales (crear y editar) usan div.fixed.inset-0.z-50
const modal = (page: Parameters<Parameters<typeof test>[1]>[0]['adminPage']) =>
  page.locator('div.fixed.inset-0.z-50')

// alias para tests que sólo usan el modal de edición
const editModal = modal

test.describe('Configuración — Métodos de Pago', () => {
  test('lista métodos de pago visible para admin', async ({ adminPage: page }) => {
    await page.goto('/metodos-pago')
    // exact:true para no matchear substrings en otros textos de la página
    await expect(page.getByText('Efectivo',     { exact: true })).toBeVisible()
    await expect(page.getByText('Transferencia', { exact: true })).toBeVisible()
    await expect(page.getByText('Crédito',       { exact: true })).toBeVisible()
  })

  test('cajero puede ver métodos de pago', async ({ cajeroPage: page }) => {
    await page.goto('/metodos-pago')
    await expect(page.getByText('Efectivo', { exact: true })).toBeVisible()
  })

  test('editar ajuste de porcentaje con preview en vivo', async ({ adminPage: page }) => {
    await page.goto('/metodos-pago')
    // Abrir modal del primer método
    await page.getByRole('button', { name: 'Editar' }).first().click()
    const modal = editModal(page)
    await expect(modal).toBeVisible({ timeout: 3_000 })
    // El modal tiene: input (nombre, sin type) + input[type="number"] (ajuste)
    // Scopear al número para no pisar el campo nombre
    await modal.locator('input[type="number"]').fill('-10')
    // AjustePreview: $1.000 × 0.90 = $900
    await expect(modal.getByText(/\$900/)).toBeVisible({ timeout: 3_000 })
    // Cerrar sin guardar
    await modal.getByRole('button', { name: 'Cancelar' }).click()
    await expect(modal).not.toBeVisible({ timeout: 3_000 })
  })

  test('toggle activo/inactivo de método de pago', async ({ adminPage: page }) => {
    await page.goto('/metodos-pago')
    // Fila del método QR — el toggle es el último button en la fila (aria-label="Desactivar"/"Activar")
    const qrRow = page.locator('div.rounded-xl').filter({
      has: page.getByText('QR', { exact: true }),
    })
    const toggle = qrRow.locator('button').last()
    // Togglear off y revertir on — esperamos que el botón se re-habilite entre clicks
    await toggle.click()
    await expect(toggle).toBeEnabled({ timeout: 3_000 })
    await toggle.click()
    await expect(toggle).toBeEnabled({ timeout: 3_000 })
  })
})

test.describe('Crear método de pago', () => {
  const NOMBRE_TEST = '[TEST] Nuevo Método'

  test.afterAll(async () => {
    const { createClient } = await import('@supabase/supabase-js')
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    await db.from('metodos_pago').delete()
      .eq('nombre', NOMBRE_TEST)
      .eq('negocio_id', NEGOCIO_TEST)
  })

  test('admin abre modal de creación con botón "+ Nuevo método"', async ({ adminPage: page }) => {
    await page.goto('/metodos-pago')
    await page.getByRole('button', { name: '+ Nuevo método' }).click()
    const m = modal(page)
    await expect(m).toBeVisible({ timeout: 3_000 })
    await expect(m.getByText('Nuevo método de pago')).toBeVisible()
    // Cancelar cierra el modal
    await m.getByRole('button', { name: 'Cancelar' }).click()
    await expect(m).not.toBeVisible({ timeout: 3_000 })
  })

  test('modal de creación muestra preview en vivo del ajuste', async ({ adminPage: page }) => {
    await page.goto('/metodos-pago')
    await page.getByRole('button', { name: '+ Nuevo método' }).click()
    const m = modal(page)
    await m.locator('input[type="number"]').fill('-10')
    // $1.000 con descuento 10% → $900
    await expect(m.getByText(/\$900/)).toBeVisible({ timeout: 3_000 })
    await m.locator('input[type="number"]').fill('5')
    // $1.000 con recargo 5% → $1.050
    await expect(m.getByText(/\$1\.050/)).toBeVisible({ timeout: 3_000 })
    await m.getByRole('button', { name: 'Cancelar' }).click()
  })

  test('admin crea nuevo método y aparece en la lista', async ({ adminPage: page }) => {
    await page.goto('/metodos-pago')
    await page.getByRole('button', { name: '+ Nuevo método' }).click()
    const m = modal(page)
    await m.locator('input[placeholder="ej: Efectivo"]').fill(NOMBRE_TEST)
    await m.locator('input[type="number"]').fill('3')
    await m.getByRole('button', { name: 'Crear' }).click()
    // La página recarga (window.location.reload) y muestra el método creado
    await expect(page.getByText(NOMBRE_TEST, { exact: true })).toBeVisible({ timeout: 10_000 })
  })
})
