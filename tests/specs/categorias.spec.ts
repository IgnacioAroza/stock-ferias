import { test, expect } from '../fixtures'
import { limpiarDatosTest } from '../helpers/db'

test.afterAll(async () => limpiarDatosTest())

test.describe('ABM Categorías', () => {
  test('crear categoría raíz', async ({ adminPage: page }) => {
    await page.goto('/admin/categorias')
    await page.getByRole('button', { name: '+ Nueva categoría' }).click()
    await page.fill('[name="nombre"]', '[TEST] Librería')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('[TEST] Librería')).toBeVisible({ timeout: 8_000 })
  })

  test('crear subcategoría', async ({ adminPage: page }) => {
    await page.goto('/admin/categorias')
    // Subir 2 niveles: span → div-texto → div-fila (donde están los botones hermanos)
    const row = page.getByText('[TEST] Librería').locator('../..')
    await row.getByRole('button', { name: '+ Sub' }).click()
    await page.fill('[name="nombre"]', '[TEST] Cuadernos')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('[TEST] Cuadernos')).toBeVisible({ timeout: 8_000 })
  })

  test('no permite nombre duplicado en el mismo nivel', async ({ adminPage: page }) => {
    await page.goto('/admin/categorias')
    await page.getByRole('button', { name: '+ Nueva categoría' }).click()
    await page.fill('[name="nombre"]', '[TEST] Librería')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.locator('text=Ya existe una categoría con ese nombre')).toBeVisible({ timeout: 5_000 })
  })

  test('editar nombre de categoría', async ({ adminPage: page }) => {
    await page.goto('/admin/categorias')
    const row = page.getByText('[TEST] Cuadernos').locator('../..')
    await row.getByRole('button', { name: 'Editar' }).click()
    await page.fill('[name="nombre"]', '[TEST] Cuadernos Edit')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('[TEST] Cuadernos Edit')).toBeVisible({ timeout: 8_000 })
  })

  test('toggle desactivar/activar categoría', async ({ adminPage: page }) => {
    await page.goto('/admin/categorias')
    const row = page.getByText('[TEST] Librería').locator('../..')
    await row.getByRole('button', { name: 'Desactivar' }).click()
    // El filtro por defecto es "Activas" y oculta la fila entera al desactivarla
    // (CategoriaRow solo renderiza si matchesFiltro() — ver CategoriasList.tsx) —
    // cambiar a "Todas" para poder ver el badge "inactiva".
    await page.getByRole('button', { name: 'Activas' }).click()
    await page.getByRole('button', { name: 'Todas' }).click()
    await expect(row.getByText('inactiva')).toBeVisible({ timeout: 5_000 })
    // exact:true porque "Desactivar" contiene "activar" como substring — sin exact
    // el botón de arriba también matchea {name:'Activar'}.
    await row.getByRole('button', { name: 'Activar', exact: true }).click()
    await expect(row.getByText('inactiva')).not.toBeVisible({ timeout: 5_000 })
  })
})
