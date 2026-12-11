import { test, expect } from '../fixtures'
import { crearCategoriaTest, limpiarDatosTest } from '../helpers/db'

let categoriaId: number

test.beforeAll(async () => {
  const cat = await crearCategoriaTest('Cat Productos')
  categoriaId = cat.id
})

test.afterAll(async () => limpiarDatosTest())

test.describe('ABM Productos — sin variantes', () => {
  test('crear producto simple', async ({ adminPage: page }) => {
    await page.goto('/admin/productos/nuevo')
    await page.getByPlaceholder('ej: CUA-A4-001').fill('T-PROD01')
    await page.getByPlaceholder('ej: Cuaderno tapa dura A4').fill('[TEST] Cuaderno A4 Simple')
    await page.locator('select').first().selectOption({ value: categoriaId.toString() })
    await page.getByPlaceholder('0,00').first().fill('800')           // costo unitario
    await page.getByPlaceholder('0,00').last().fill('1500')            // precio de venta
    // stock inicial — no getByPlaceholder('0') solo: desde que existe la sección
    // "Promo por cantidad" (input promo_valor, también placeholder="0" pero step=0.01),
    // hay 2 inputs con placeholder "0"; el de stock es el único con step="1".
    await page.locator('input[placeholder="0"][step="1"]').fill('20')
    await page.getByRole('button', { name: 'guardar cambios' }).click()
    await expect(page).toHaveURL('/admin/productos', { timeout: 10_000 })
    await expect(page.getByText('[TEST] Cuaderno A4 Simple')).toBeVisible()
  })

  test('código duplicado muestra error', async ({ adminPage: page }) => {
    await page.goto('/admin/productos/nuevo')
    await page.getByPlaceholder('ej: CUA-A4-001').fill('T-PROD01')
    await page.getByPlaceholder('ej: Cuaderno tapa dura A4').fill('[TEST] Duplicado')
    await page.locator('select').first().selectOption({ value: categoriaId.toString() })
    await page.getByPlaceholder('0,00').first().fill('50')
    await page.getByPlaceholder('0,00').last().fill('100')
    await page.locator('input[placeholder="0"][step="1"]').fill('5')  // stock inicial
    await page.getByRole('button', { name: 'guardar cambios' }).click()
    await expect(page.getByText('Ya existe un producto con ese código')).toBeVisible({ timeout: 5_000 })
  })

  test('toggle desactivar producto', async ({ adminPage: page }) => {
    await page.goto('/admin/productos')
    await page.getByPlaceholder('buscar nombre o código...').fill('[TEST] Cuaderno A4 Simple')
    const row = page.getByRole('row').filter({ hasText: '[TEST] Cuaderno A4 Simple' })
    // RowActions (components/RowActions.tsx) muestra Editar/Desactivar/Eliminar como
    // 3 botones siempre visibles en la fila — no hay menú "..." que abrir primero.
    await row.getByRole('button', { name: 'Desactivar' }).click()
    // El filtro estado es el componente EstadoFiltro (botón + dropdown), no un
    // <select> nativo — el único <select> real en esta página es el de categoría.
    await page.getByRole('button', { name: 'Activos' }).click()
    await page.getByRole('button', { name: 'Todos' }).click()
    await expect(
      page.getByRole('row').filter({ hasText: '[TEST] Cuaderno A4 Simple' }).getByText('inactivo')
    ).toBeVisible({ timeout: 5_000 })
  })
})

test.describe('ABM Productos — con variantes', () => {
  test('crear producto con variantes', async ({ adminPage: page }) => {
    await page.goto('/admin/productos/nuevo')
    await page.getByPlaceholder('ej: CUA-A4-001').fill('T-VAR01')
    await page.getByPlaceholder('ej: Cuaderno tapa dura A4').fill('[TEST] Cuaderno con Variantes')
    await page.locator('select').first().selectOption({ value: categoriaId.toString() })
    // Activar variantes via checkbox
    await page.locator('#tiene-variantes').check()
    // Agregar variante
    await page.getByRole('button', { name: '+ agregar variante' }).click()
    await page.getByPlaceholder('ej: Tapa Dura').fill('Tapa Dura')
    await page.getByPlaceholder('0').nth(0).fill('500')    // costo
    await page.getByPlaceholder('0').nth(1).fill('2000')   // precio
    await page.getByPlaceholder('0').nth(2).fill('15')     // stock
    await page.getByRole('button', { name: 'guardar cambios' }).click()
    await expect(page).toHaveURL('/admin/productos', { timeout: 10_000 })
    await expect(page.getByText('[TEST] Cuaderno con Variantes')).toBeVisible()
  })

  test('variante con nombre duplicado muestra error', async ({ adminPage: page }) => {
    await page.goto('/admin/productos')
    await page.getByPlaceholder('buscar nombre o código...').fill('[TEST] Cuaderno con Variantes')
    const row = page.getByRole('row').filter({ hasText: '[TEST] Cuaderno con Variantes' })
    // "Editar" es un botón (title="Editar", hace router.push), no un link — no hay
    // menú "..." que abrir antes (ver RowActions.tsx: 3 botones siempre visibles).
    await row.getByRole('button', { name: 'Editar' }).click()
    await expect(page).toHaveURL(/\/admin\/productos\/\d+/, { timeout: 8_000 })
    // Agregar variante con nombre duplicado
    await page.getByRole('button', { name: '+ agregar variante' }).click()
    await page.getByPlaceholder('ej: Tapa Dura').last().fill('Tapa Dura')
    await page.getByRole('button', { name: 'guardar cambios' }).click()
    await expect(page.getByText('Ya existe una variante con ese nombre')).toBeVisible({ timeout: 5_000 })
  })
})

test.describe('ABM Productos — categoría inline', () => {
  test('crear categoría desde formulario sin salir de la página', async ({ adminPage: page }) => {
    await page.goto('/admin/productos/nuevo')
    await page.getByRole('button', { name: '+ nueva' }).click()
    await page.getByPlaceholder('Nombre *').fill('[TEST] Cat Inline')
    await page.getByRole('button', { name: 'Crear categoría' }).click()
    // Verificar que la nueva categoría aparece seleccionada en el select
    await expect(page.locator('select').first()).toContainText('[TEST] Cat Inline', { timeout: 5_000 })
  })
})
