import { test, expect } from '../fixtures'

test.describe('Dashboard y Reportes', () => {
  test('dashboard carga con KPIs del día', async ({ adminPage: page }) => {
    await page.goto('/dashboard')
    // KPICard titles render as <p className="text-xs text-zinc-500">
    await expect(page.getByText('Ingresos',           { exact: true })).toBeVisible({ timeout: 8_000 })
    await expect(page.getByText('Pendientes',          { exact: true })).toBeVisible({ timeout: 3_000 })
    await expect(page.getByText('Unidades vendidas',   { exact: true })).toBeVisible({ timeout: 3_000 })
    await expect(page.getByText('Ticket promedio',     { exact: true })).toBeVisible({ timeout: 3_000 })
  })

  test('filtro "Hoy" actualiza la URL', async ({ adminPage: page }) => {
    await page.goto('/dashboard')
    // DateFilterBar: div.relative > button es el trigger (único en esta página)
    await page.locator('div.relative > button').click()
    // El popover abre con los presets
    await page.getByRole('button', { name: 'Hoy', exact: true }).click()
    // La navegación setea desde= y hasta= con la fecha de hoy
    await expect(page).toHaveURL(/desde=\d{4}-\d{2}-\d{2}/, { timeout: 5_000 })
    await expect(page).toHaveURL(/hasta=\d{4}-\d{2}-\d{2}/, { timeout: 3_000 })
  })

  test('filtro "Esta semana" actualiza la URL', async ({ adminPage: page }) => {
    await page.goto('/dashboard')
    await page.locator('div.relative > button').click()
    await page.getByRole('button', { name: 'Esta semana' }).click()
    // La fecha desde apunta al inicio de semana (≤ today)
    await expect(page).toHaveURL(/desde=\d{4}-\d{2}-\d{2}/, { timeout: 5_000 })
  })

  test('calendario dashboard no navega al seleccionar fechas — requiere Aplicar', async ({ adminPage: page }) => {
    await page.goto('/dashboard')
    await page.locator('div.relative > button').click()

    const aplicar = page.getByRole('button', { name: 'Aplicar' })
    await expect(aplicar).toBeVisible()

    const dias = page.locator('td button:not([disabled])')

    // Primer click → DayPicker crea rango de un día, el calendario NO cierra ni navega
    await dias.first().click()
    await expect(aplicar).toBeVisible()

    // Segundo click → extiende el rango, sigue sin navegar
    await dias.nth(5).click()
    await expect(aplicar).toBeVisible()

    // Solo Aplicar navega y cierra el popover
    await aplicar.click()
    await expect(page).toHaveURL(/desde=\d{4}-\d{2}-\d{2}.*hasta=\d{4}-\d{2}-\d{2}/, { timeout: 5_000 })
    await expect(aplicar).not.toBeVisible()
  })

  test('historial de reportes carga sin error', async ({ adminPage: page }) => {
    await page.goto('/reportes')
    // La tabla aparece si hay datos; si no, se muestra el mensaje vacío
    const table    = page.locator('table')
    const sinDatos = page.getByText('Sin resultados para los filtros seleccionados')
    await expect(table.or(sinDatos)).toBeVisible({ timeout: 8_000 })
  })

  test('calendario reportes no navega al seleccionar fechas — requiere Aplicar', async ({ adminPage: page }) => {
    await page.goto('/reportes')

    // Abrir el date picker: primer botón dentro del filtro de fechas
    await page.locator('div.relative.flex button').first().click()

    const aplicar = page.getByRole('button', { name: 'Aplicar' })
    await expect(aplicar).toBeVisible()

    const dias = page.locator('td button:not([disabled])')

    // Primer click → el calendario NO cierra ni navega
    await dias.first().click()
    await expect(aplicar).toBeVisible()

    // Segundo click → sigue sin navegar
    await dias.nth(5).click()
    await expect(aplicar).toBeVisible()

    // Solo Aplicar navega y cierra el popover
    await aplicar.click()
    await expect(page).toHaveURL(/desde=\d{4}-\d{2}-\d{2}.*hasta=\d{4}-\d{2}-\d{2}/, { timeout: 5_000 })
    await expect(aplicar).not.toBeVisible()
  })

  test('cajero puede acceder al dashboard', async ({ cajeroPage: page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL('/dashboard', { timeout: 8_000 })
    await expect(page.getByText('Ingresos', { exact: true })).toBeVisible({ timeout: 8_000 })
  })
})
