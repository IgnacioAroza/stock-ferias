import { test, expect } from '../fixtures'
import { type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import {
  crearCategoriaTest,
  crearProductoTest,
  crearProductoConVariantesTest,
  setPromoProducto,
  setPromoVariante,
  limpiarDatosTest,
} from '../helpers/db'

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// crearProductoConVariantesTest no devuelve los IDs de las variantes creadas — se buscan
// por nombre directo en la tabla (los nombres de variante usados en este archivo son únicos
// por producto, así que .single() siempre matchea exactamente una fila).
async function getVarianteId(productoId: number, nombreParte: string): Promise<number> {
  const { data, error } = await adminClient()
    .from('producto_variantes')
    .select('id')
    .eq('producto_id', productoId)
    .ilike('nombre', `%${nombreParte}%`)
    .single()
  if (error) throw error
  return data.id as number
}

// CartItemRow renderiza como <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">.
// Se distingue de ComboCartGroup (border-orange-400/30 bg-orange-400/5) y de
// DescuentoCartRow (border-violet-400/30 bg-zinc-900) porque ninguno de esos dos tiene
// simultáneamente border-zinc-800 + bg-zinc-900. Filtramos por el texto del ítem (código,
// detalle o nombre de variante) para escopar cada fila cuando hay más de un ítem en el carrito.
const cartRow = (page: Page, texto: string) =>
  page.locator('div.rounded-2xl.border-zinc-800.bg-zinc-900').filter({ hasText: texto })

async function abrirCarrito(page: Page) {
  await page.getByRole('button', { name: /ver pedido/ }).click()
}

// Busca el producto por su detalle y lo toca. Si no tiene variantes, ProductCard lo agrega
// directo al carrito (cantidad 1); si tiene variantes, abre el VarianteModal.
async function buscarYTocarProducto(page: Page, detalle: string) {
  await page.goto('/vender')
  await page.fill('input[placeholder*="buscar"]', detalle)
  await page.getByText(`[TEST] ${detalle}`).click()
}

// Con el VarianteModal ya abierto: selecciona la variante por nombre, sube la cantidad con
// el botón "+" del selector (arranca siempre en 1, ver PdV.tsx handleProductTap) y confirma.
async function seleccionarVarianteYAgregar(page: Page, nombreVariante: string, cantidad = 1) {
  await page.locator('button', { hasText: nombreVariante }).click()
  for (let i = 1; i < cantidad; i++) {
    // exact:true: sin esto, "+" matchea por substring el texto del hint de promo
    // ("🏷️ 2+ combinando variantes") que VarianteModal muestra en la fila de la
    // variante o del producto cuando hay una promo por cantidad configurada.
    await page.getByRole('button', { name: '+', exact: true }).click()
  }
  await page.getByRole('button', { name: /Agregar al pedido/ }).click()
  // El header del VarianteModal repite el mismo texto que el ProductCard de atrás
  // ([TEST] <detalle>) — esperar a que el modal termine de desmontarse evita un
  // "strict mode violation" (2 matches) si el helper vuelve a buscar ese texto
  // para reabrir el modal y agregar una segunda variante en el mismo test.
  await expect(page.getByRole('button', { name: /Agregar al pedido/ })).toHaveCount(0)
}

let catId: number

test.describe('Promo por cantidad', () => {
  test.beforeAll(async () => {
    const cat = await crearCategoriaTest('Promo Cantidad Cat')
    catId = cat.id
  })

  test.afterAll(async () => limpiarDatosTest())

  test.describe('Promo a nivel de producto simple (sin variantes)', () => {
    test.beforeAll(async () => {
      const prod = await crearProductoTest({
        codigo: 'PROMOQ1', detalle: 'Promo Prod Simple',
        categoriaId: catId, precioVenta: 1000, stock: 50,
      })
      await setPromoProducto(prod.id, { cantidadMinima: 3, tipo: 'descuento_pct', valor: 20 })
    })

    test('bajo el mínimo mantiene precio de lista; al alcanzarlo aplica el descuento', async ({ vendedorPage: page }) => {
      await buscarYTocarProducto(page, 'Promo Prod Simple')
      await abrirCarrito(page)
      const row = cartRow(page, 'Promo Prod Simple')

      // cantidad 1 -> 2 (todavía bajo el mínimo de 3)
      await row.getByRole('button', { name: '+' }).click()
      await expect(row.getByRole('button', { name: /c\/u/ })).toContainText('1.000,00')
      await expect(row.getByText('PROMO', { exact: true })).toHaveCount(0)

      // cantidad 2 -> 3 (alcanza el mínimo): 1000 * (1 - 20/100) = 800,00
      await row.getByRole('button', { name: '+' }).click()
      await expect(row.getByRole('button', { name: /c\/u/ })).toContainText('800,00')
      await expect(row.getByText('PROMO', { exact: true })).toBeVisible()
    })
  })

  test.describe('Promo a nivel de variante puntual', () => {
    let productoId: number
    test.beforeAll(async () => {
      const prod = await crearProductoConVariantesTest({
        codigo: 'PROMOQ2', detalle: 'Promo Prod Var Puntual', categoriaId: catId,
        variantes: [
          { nombre: 'Rojo', precioVenta: 1000, stock: 20 },
          { nombre: 'Azul', precioVenta: 1000, stock: 20 },
        ],
      })
      productoId = prod.id
      const rojoId = await getVarianteId(productoId, 'Rojo')
      // Solo la variante Rojo tiene promo propia; Azul y el producto padre quedan sin configurar.
      await setPromoVariante(rojoId, { cantidadMinima: 2, tipo: 'precio_fijo', valor: 300 })
    })

    test('la variante con promo propia aplica su precio; la otra variante no se ve afectada', async ({ vendedorPage: page }) => {
      await buscarYTocarProducto(page, 'Promo Prod Var Puntual')
      await seleccionarVarianteYAgregar(page, 'Rojo', 2)
      // El modal cierra al agregar; el producto sigue visible en la lista filtrada → tocarlo de nuevo
      await page.getByText('[TEST] Promo Prod Var Puntual').click()
      await seleccionarVarianteYAgregar(page, 'Azul', 2)

      await abrirCarrito(page)
      const rowRojo = cartRow(page, 'Rojo')
      const rowAzul = cartRow(page, 'Azul')

      // Rojo alcanza su propio mínimo (2) → precio_fijo $300
      await expect(rowRojo.getByRole('button', { name: /c\/u/ })).toContainText('300,00')
      await expect(rowRojo.getByText('PROMO', { exact: true })).toBeVisible()

      // Azul no tiene promo propia ni el producto padre tiene promo configurada → precio de lista
      await expect(rowAzul.getByRole('button', { name: /c\/u/ })).toContainText('1.000,00')
      await expect(rowAzul.getByText('PROMO', { exact: true })).toHaveCount(0)
    })
  })

  test.describe('Promo a nivel de producto sumando variantes (ítem9b)', () => {
    let productoId: number
    test.beforeAll(async () => {
      const prod = await crearProductoConVariantesTest({
        codigo: 'PROMOQ3', detalle: 'Promo Prod Var Suma', categoriaId: catId,
        variantes: [
          { nombre: 'Menta', precioVenta: 1000, stock: 20 },
          { nombre: 'Limon', precioVenta: 1000, stock: 20 },
        ],
      })
      productoId = prod.id
      // Promo solo en el producto (suma variantes); ninguna variante tiene promo propia.
      await setPromoProducto(productoId, { cantidadMinima: 3, tipo: 'descuento_pct', valor: 10 })
    })

    test('la suma de cantidades entre variantes distintas dispara la promo de producto', async ({ vendedorPage: page }) => {
      await buscarYTocarProducto(page, 'Promo Prod Var Suma')
      await seleccionarVarianteYAgregar(page, 'Menta', 2)
      await page.getByText('[TEST] Promo Prod Var Suma').click()
      await seleccionarVarianteYAgregar(page, 'Limon', 1)

      await abrirCarrito(page)
      const rowMenta = cartRow(page, 'Menta')
      const rowLimon = cartRow(page, 'Limon')

      // Menta(2) + Limon(1) = 3 → alcanza el mínimo del producto: 1000 * (1 - 10/100) = 900,00
      await expect(rowMenta.getByRole('button', { name: /c\/u/ })).toContainText('900,00')
      await expect(rowMenta.getByText('PROMO', { exact: true })).toBeVisible()
      await expect(rowLimon.getByRole('button', { name: /c\/u/ })).toContainText('900,00')
      await expect(rowLimon.getByText('PROMO', { exact: true })).toBeVisible()
    })
  })

  test.describe('Prioridad: promo de variante puntual gana sobre la de producto', () => {
    let productoId: number
    test.beforeAll(async () => {
      const prod = await crearProductoConVariantesTest({
        codigo: 'PROMOQ4', detalle: 'Promo Prod Prioridad', categoriaId: catId,
        variantes: [
          { nombre: 'Verde', precioVenta: 1000, stock: 20 },
          { nombre: 'Amarillo', precioVenta: 1000, stock: 20 },
        ],
      })
      productoId = prod.id
      // Promo de producto: mínimo 3, precio_fijo $100
      await setPromoProducto(productoId, { cantidadMinima: 3, tipo: 'precio_fijo', valor: 100 })
      // Promo propia de Verde: mínimo 2, precio_fijo $50 (distinta y con mínimo menor)
      const verdeId = await getVarianteId(productoId, 'Verde')
      await setPromoVariante(verdeId, { cantidadMinima: 2, tipo: 'precio_fijo', valor: 50 })
    })

    test('la variante con promo propia usa su propio valor; la que no tiene cae a la de producto', async ({ vendedorPage: page }) => {
      await buscarYTocarProducto(page, 'Promo Prod Prioridad')
      await seleccionarVarianteYAgregar(page, 'Verde', 2)
      await page.getByText('[TEST] Promo Prod Prioridad').click()
      await seleccionarVarianteYAgregar(page, 'Amarillo', 1)

      await abrirCarrito(page)
      const rowVerde = cartRow(page, 'Verde')
      const rowAmarillo = cartRow(page, 'Amarillo')

      // Verde alcanza su propio mínimo (2) → usa SU promo ($50), no la de producto ($100)
      await expect(rowVerde.getByRole('button', { name: /c\/u/ })).toContainText('50,00')
      // Amarillo no tiene promo propia → el total del producto (2+1=3) alcanza el mínimo → $100
      await expect(rowAmarillo.getByRole('button', { name: /c\/u/ })).toContainText('100,00')
    })
  })

  test.describe('Precio manual no se recalcula por promo', () => {
    test.beforeAll(async () => {
      const prod = await crearProductoTest({
        codigo: 'PROMOQ5', detalle: 'Promo Prod Manual',
        categoriaId: catId, precioVenta: 1000, stock: 50,
      })
      await setPromoProducto(prod.id, { cantidadMinima: 2, tipo: 'descuento_pct', valor: 50 })
    })

    test('editar el precio a mano lo deja fijo aunque cambie la cantidad', async ({ vendedorPage: page }) => {
      await buscarYTocarProducto(page, 'Promo Prod Manual')
      await abrirCarrito(page)
      const row = cartRow(page, 'Promo Prod Manual')

      // Alcanzar el mínimo (1 -> 2) para confirmar que la promo aplicaría de no ser por la edición manual
      await row.getByRole('button', { name: '+' }).click()
      await expect(row.getByRole('button', { name: /c\/u/ })).toContainText('500,00')

      // Editar el precio a mano (mismo patrón que el regateo en pdv.spec.ts)
      await row.getByRole('button', { name: /c\/u/ }).click()
      const precioInput = row.locator('input[type="number"]')
      await precioInput.fill('777')
      await precioInput.press('Enter')
      await expect(row.getByRole('button', { name: /c\/u/ })).toContainText('777,00')
      await expect(row.getByText('PROMO', { exact: true })).toHaveCount(0)

      // Subir cantidad: el precio manual no debe recalcularse
      await row.getByRole('button', { name: '+' }).click()
      await expect(row.getByRole('button', { name: /c\/u/ })).toContainText('777,00')

      // Bajar cantidad: tampoco
      await row.getByRole('button', { name: '−' }).click()
      await row.getByRole('button', { name: '−' }).click()
      await expect(row.getByRole('button', { name: /c\/u/ })).toContainText('777,00')
    })
  })
})
