import { test, expect } from '../fixtures'
import { crearCategoriaTest, crearProductoTest, crearProductoConVariantesTest, limpiarDatosTest } from '../helpers/db'

let catId: number

test.beforeAll(async () => {
  const cat = await crearCategoriaTest('PdV Test Cat')
  catId = cat.id
  await crearProductoTest({ codigo: 'PDV01', detalle: 'Lapicera PdV', categoriaId: cat.id, precioVenta: 500, stock: 50 })
  await crearProductoTest({ codigo: 'PDV02', detalle: 'Borrador PdV', categoriaId: cat.id, precioVenta: 200, stock: 0 })
  await crearProductoConVariantesTest({
    codigo: 'PDV03', detalle: 'Cuaderno PdV Var', categoriaId: cat.id,
    variantes: [
      { nombre: 'Tapa Dura', precioVenta: 1500, stock: 10 },
      { nombre: 'Tapa Blanda', precioVenta: 1200, stock: 0 },
    ],
  })
})

test.afterAll(async () => limpiarDatosTest())

test.describe('PdV — búsqueda y navegación', () => {
  test('buscador encuentra producto por nombre', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    // Placeholder real: "buscar por código, nombre, categoría..."
    await page.fill('input[placeholder*="buscar"]', 'Lapicera PdV')
    await expect(page.getByText('[TEST] Lapicera PdV')).toBeVisible({ timeout: 8_000 })
  })

  test('producto sin stock aparece deshabilitado', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    await page.fill('input[placeholder*="buscar"]', 'Borrador PdV')
    // ProductCard es un <button disabled> cuando stock=0
    await expect(
      page.locator('button[disabled]', { hasText: '[TEST] Borrador PdV' })
    ).toBeVisible({ timeout: 5_000 })
  })
})

test.describe('PdV — carrito', () => {
  test('agregar producto simple y enviar pedido', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    await page.fill('input[placeholder*="buscar"]', 'Lapicera PdV')
    // Tocar ProductCard → agrega al carrito
    await page.getByText('[TEST] Lapicera PdV').click()
    // CartPill aparece → abrir carrito
    await page.getByRole('button', { name: /ver pedido/ }).click()
    // Enviar pedido
    await page.getByRole('button', { name: 'Enviar pedido' }).click()
    await expect(page.getByText('N° de orden')).toBeVisible({ timeout: 10_000 })
  })

  test('precio editable por ítem (regateo)', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    await page.fill('input[placeholder*="buscar"]', 'Lapicera PdV')
    await page.getByText('[TEST] Lapicera PdV').click()
    await page.getByRole('button', { name: /ver pedido/ }).click()
    // Click en el precio para editarlo (botón que muestra "$X,XX c/u")
    await page.getByRole('button', { name: /c\/u/ }).click()
    const precioInput = page.locator('input[type="number"]')
    await precioInput.fill('400')
    await precioInput.press('Enter')
    // Verificar que el precio actualizado se muestra
    await expect(page.getByRole('button', { name: /c\/u/ })).toContainText('400', { timeout: 3_000 })
  })

  test('eliminar ítem del carrito', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    await page.fill('input[placeholder*="buscar"]', 'Lapicera PdV')
    await page.getByText('[TEST] Lapicera PdV').click()
    await page.getByRole('button', { name: /ver pedido/ }).click()
    // El CartItemRow tiene un botón "✕" para eliminar
    await page.locator('button', { hasText: '✕' }).click()
    await expect(page.getByText('El pedido está vacío')).toBeVisible({ timeout: 3_000 })
  })
})

test.describe('PdV — variantes', () => {
  test('producto con variantes abre selector de variantes', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    await page.fill('input[placeholder*="buscar"]', 'Cuaderno PdV Var')
    await page.getByText('[TEST] Cuaderno PdV Var').click()
    // VarianteModal se abre con las opciones
    await expect(page.getByText('Tapa Dura')).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText('Tapa Blanda')).toBeVisible()
  })

  test('variante sin stock aparece deshabilitada', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    await page.fill('input[placeholder*="buscar"]', 'Cuaderno PdV Var')
    await page.getByText('[TEST] Cuaderno PdV Var').click()
    // "Tapa Blanda" tiene stock=0 → button disabled + texto "agotado"
    const varianteBlanda = page.locator('button[disabled]', { hasText: 'Tapa Blanda' })
    await expect(varianteBlanda).toBeVisible({ timeout: 5_000 })
    await expect(varianteBlanda.getByText('agotado')).toBeVisible()
  })

  test('seleccionar variante con stock y agregar al carrito', async ({ vendedorPage: page }) => {
    await page.goto('/vender')
    await page.fill('input[placeholder*="buscar"]', 'Cuaderno PdV Var')
    await page.getByText('[TEST] Cuaderno PdV Var').click()
    // Seleccionar "Tapa Dura" (tiene stock)
    await page.locator('button', { hasText: 'Tapa Dura' }).click()
    // Click en "Agregar al pedido · $X"
    await page.getByRole('button', { name: /Agregar al pedido/ }).click()
    // CartPill aparece (artículo en carrito)
    await expect(page.getByRole('button', { name: /ver pedido/ })).toBeVisible({ timeout: 5_000 })
  })
})
