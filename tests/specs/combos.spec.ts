import { test, expect } from '../fixtures'
import { type Page } from '@playwright/test'
import {
  crearCategoriaTest,
  crearProductoTest,
  crearComboTest,
  limpiarDatosTest,
} from '../helpers/db'
import { createClient } from '@supabase/supabase-js'

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

async function getStock(productoId: number): Promise<number> {
  const { data } = await adminClient()
    .from('productos').select('stock').eq('id', productoId).single()
  return data?.stock ?? -1
}

// Cancela pedidos pendientes que referencien alguno de los productos dados (vía DB,
// sin afectar stock) para que cada test empiece con la columna Pendientes limpia.
async function cancelarPendientesTest(productoIds: number[]) {
  const db = adminClient()
  const { data: items } = await db
    .from('pedido_items').select('pedido_id').in('producto_id', productoIds)
  if (!items?.length) return
  const ids = [...new Set(items.map((i) => i.pedido_id as string))]
  await db.from('pedidos').update({ estado: 'cancelado' })
    .in('id', ids).eq('estado', 'pendiente')
}

// Agrega el combo al carrito y envía el pedido desde /vender.
// Nota: los combos en PdV.tsx NO se filtran por el buscador de texto — la sección de
// combos solo se oculta cuando hay una búsqueda activa (showSearch), pero siempre
// muestra TODOS los combos activos del negocio. Por eso acá se busca la ComboCard
// directamente por su nombre en la pantalla principal, sin tocar el input de búsqueda.
async function agregarComboYEnviarPedido(page: Page, comboNombre: string) {
  await page.goto('/vender')
  await page.locator('button').filter({ hasText: comboNombre }).click()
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

// CobroPanel es el overlay fixed — se identifica por el texto "Método de pago" que solo él tiene
const cobroPanel = (page: Page) =>
  page.locator('div.fixed.inset-0').filter({ has: page.locator('text=Método de pago') })

let categoriaId: number

// ── Productos para el ABM de combos (admin) ─────────────────────────────────────
let prodAdminA: { id: number; detalle: string }
let prodAdminB: { id: number; detalle: string }

// ── Combo pre-creado (vía helper) para el test de edición ───────────────────────
let comboEdit: { id: number; nombre: string }

// ── Productos + combo para el test de agregar al carrito (vendedor) ────────────
let prodVendA: { id: number; detalle: string }
let prodVendB: { id: number; detalle: string }
let comboVenta: { id: number; nombre: string }

// ── Productos + combo con un componente sin stock ───────────────────────────────
let comboSinStock: { id: number; nombre: string }

// ── Productos + combo para el test de descuento de stock server-side ───────────
let prodStockA: { id: number; detalle: string }
let prodStockB: { id: number; detalle: string }
let comboStock: { id: number; nombre: string }
const CANTIDAD_A_EN_COMBO = 2
const CANTIDAD_B_EN_COMBO = 1

test.beforeAll(async () => {
  const cat = await crearCategoriaTest('Combos Test Cat')
  categoriaId = cat.id

  let prodEditA: { id: number; detalle: string }
  let prodEditB: { id: number; detalle: string }

  ;[
    prodAdminA, prodAdminB,
    prodEditA, prodEditB,
    prodVendA, prodVendB,
    prodStockA, prodStockB,
  ] = await Promise.all([
    crearProductoTest({ codigo: 'CMBOA1', detalle: 'Combo Admin ProdA', categoriaId, precioVenta: 1000, stock: 20 }),
    crearProductoTest({ codigo: 'CMBOA2', detalle: 'Combo Admin ProdB', categoriaId, precioVenta: 500, stock: 20 }),
    crearProductoTest({ codigo: 'CMBOE1', detalle: 'Combo Edit ProdA', categoriaId, precioVenta: 600, stock: 10 }),
    crearProductoTest({ codigo: 'CMBOE2', detalle: 'Combo Edit ProdB', categoriaId, precioVenta: 400, stock: 10 }),
    crearProductoTest({ codigo: 'CMBOV1', detalle: 'Combo Vend ProdA', categoriaId, precioVenta: 1000, stock: 20 }),
    crearProductoTest({ codigo: 'CMBOV2', detalle: 'Combo Vend ProdB', categoriaId, precioVenta: 500, stock: 20 }),
    crearProductoTest({ codigo: 'CMBOI1', detalle: 'Combo Integ ProdA', categoriaId, precioVenta: 1000, stock: 20 }),
    crearProductoTest({ codigo: 'CMBOI2', detalle: 'Combo Integ ProdB', categoriaId, precioVenta: 500, stock: 15 }),
  ])

  const [prodNoStockA, prodNoStockB] = await Promise.all([
    crearProductoTest({ codigo: 'CMBOS1', detalle: 'Combo NoStock ProdA', categoriaId, precioVenta: 300, stock: 0 }),
    crearProductoTest({ codigo: 'CMBOS2', detalle: 'Combo NoStock ProdB', categoriaId, precioVenta: 200, stock: 10 }),
  ])

  ;[comboEdit, comboVenta, comboSinStock, comboStock] = await Promise.all([
    crearComboTest({
      nombre: 'Combo Edicion',
      precio: 800,
      items: [{ productoId: prodEditA.id }, { productoId: prodEditB.id }],
    }),
    crearComboTest({
      nombre: 'Combo Vendedor Carrito',
      precio: 900, // valorSinCombo = 1000 + 500 = 1500 → factor 0.6
      items: [{ productoId: prodVendA.id }, { productoId: prodVendB.id }],
    }),
    crearComboTest({
      nombre: 'Combo Sin Stock',
      precio: 400,
      items: [{ productoId: prodNoStockA.id }, { productoId: prodNoStockB.id }],
    }),
    crearComboTest({
      nombre: 'Combo Integracion Stock',
      precio: 1500,
      items: [
        { productoId: prodStockA.id, cantidad: CANTIDAD_A_EN_COMBO },
        { productoId: prodStockB.id, cantidad: CANTIDAD_B_EN_COMBO },
      ],
    }),
  ])
})

test.afterAll(async () => limpiarDatosTest())

test.describe('Combos', () => {
  test.describe('Admin ABM de combos', () => {
    test('crear un combo con 2 productos aparece en la lista con el precio correcto', async ({ adminPage: page }) => {
      await page.goto('/admin/combos/nuevo')
      await page.getByPlaceholder('ej: Vuelta al cole').fill('[TEST] Combo Escolar')

      await page.getByPlaceholder('buscar producto por nombre o código...').fill(prodAdminA.detalle)
      await page.getByText(prodAdminA.detalle).click()
      await page.getByPlaceholder('buscar producto por nombre o código...').fill(prodAdminB.detalle)
      await page.getByText(prodAdminB.detalle).click()

      await page.getByPlaceholder('0,00').fill('1200')

      await page.getByRole('button', { name: 'guardar cambios' }).click()
      await expect(page).toHaveURL('/admin/combos', { timeout: 10_000 })

      await page.getByPlaceholder('buscar combo...').fill('Combo Escolar')
      const row = page.getByRole('row').filter({ hasText: 'Combo Escolar' })
      await expect(row).toBeVisible({ timeout: 5_000 })
      await expect(row).toContainText('$1.200')
    })

    test('intentar guardar con un solo producto agregado se bloquea client-side', async ({ adminPage: page }) => {
      await page.goto('/admin/combos/nuevo')
      await page.getByPlaceholder('ej: Vuelta al cole').fill('[TEST] Combo Incompleto')
      await page.getByPlaceholder('0,00').fill('500')

      await page.getByPlaceholder('buscar producto por nombre o código...').fill(prodAdminA.detalle)
      await page.getByText(prodAdminA.detalle).click()

      await page.getByRole('button', { name: 'guardar cambios' }).click()
      await expect(page.getByText('Agregá al menos 2 productos al combo.')).toBeVisible({ timeout: 5_000 })
    })

    test('editar un combo existente y cambiar el precio persiste', async ({ adminPage: page }) => {
      await page.goto(`/admin/combos/${comboEdit.id}`)
      await expect(page.getByPlaceholder('0,00')).toHaveValue('800', { timeout: 8_000 })

      await page.getByPlaceholder('0,00').fill('950')
      await page.getByRole('button', { name: 'guardar cambios' }).click()
      await expect(page).toHaveURL('/admin/combos', { timeout: 10_000 })

      await page.getByPlaceholder('buscar combo...').fill('Combo Edicion')
      const row = page.getByRole('row').filter({ hasText: 'Combo Edicion' })
      await expect(row).toBeVisible({ timeout: 5_000 })
      await expect(row).toContainText('$950')
    })

    test('muestra "valor sin combo" y "ahorro" cuando el precio es menor a la suma de los componentes', async ({ adminPage: page }) => {
      await page.goto('/admin/combos/nuevo')
      await page.getByPlaceholder('ej: Vuelta al cole').fill('[TEST] Combo Ahorro Preview')

      await page.getByPlaceholder('buscar producto por nombre o código...').fill(prodAdminA.detalle)
      await page.getByText(prodAdminA.detalle).click()
      await page.getByPlaceholder('buscar producto por nombre o código...').fill(prodAdminB.detalle)
      await page.getByText(prodAdminB.detalle).click()

      // Sin combo: 1000 + 500 = 1500. Con precio de combo 1200 → ahorro de 300.
      await page.getByPlaceholder('0,00').fill('1200')

      await expect(page.getByText('valor sin combo: $1.500')).toBeVisible({ timeout: 5_000 })
      await expect(page.getByText('ahorro $300')).toBeVisible()
      // No se guarda: no queda nada que limpiar en la DB.
    })
  })

  test.describe('Vendedor — agregar combo al carrito', () => {
    test('tocar la ComboCard agrega el combo con el precio prorrateado por componente', async ({ vendedorPage: page }) => {
      await page.goto('/vender')

      const comboButton = page.locator('button').filter({ hasText: comboVenta.nombre })
      await expect(comboButton).toBeVisible({ timeout: 10_000 })
      await comboButton.click()

      const cartPillButton = page.getByRole('button', { name: /ver pedido/ })
      await expect(cartPillButton).toBeVisible({ timeout: 5_000 })
      // Prorrateado: 1000*0.6 + 500*0.6 = 900 (factor = 900/1500). El precio de lista
      // sumaría 1500 — si se mostrara eso, el prorrateo no estaría aplicándose.
      await expect(cartPillButton).toContainText('900,00')
      await expect(cartPillButton).not.toContainText('1.500,00')

      await cartPillButton.click()
      await expect(page.getByText(comboVenta.nombre)).toBeVisible()
      // El total del grupo del combo y el subtotal del footer coinciden ($900,00 —
      // no hay otro ítem en el carrito), por eso .first() para evitar ambigüedad.
      await expect(page.getByText('$900,00').first()).toBeVisible()
    })

    test('combo con un componente sin stock aparece deshabilitado y no se puede agregar', async ({ vendedorPage: page }) => {
      await page.goto('/vender')

      const comboButton = page.locator('button').filter({ hasText: comboSinStock.nombre })
      await expect(comboButton).toBeVisible({ timeout: 10_000 })
      await expect(comboButton).toBeDisabled()
      // Scopeado al botón de esta card: el texto "sin stock..." es genérico y podría
      // repetirse en otras ComboCards del negocio si hubiera más de una sin stock.
      await expect(comboButton.getByText('sin stock de algún componente')).toBeVisible()

      // No hay forma de agregarlo al carrito: el CartPill ("ver pedido") no debe aparecer.
      await expect(page.getByRole('button', { name: /ver pedido/ })).not.toBeVisible()
    })
  })

  test.describe('Venta con combo — descuenta stock de todos los componentes', () => {
    test.beforeEach(async () => {
      await cancelarPendientesTest([prodStockA.id, prodStockB.id])
    })

    test('cobrar un pedido con combo descuenta el stock de cada producto componente según su cantidad', async ({ vendedorPage, cajeroPage }) => {
      const stockAAntes = await getStock(prodStockA.id)
      const stockBAntes = await getStock(prodStockB.id)

      await agregarComboYEnviarPedido(vendedorPage, comboStock.nombre)

      await cajeroPage.goto('/caja')
      await pendientesButtons(cajeroPage).first().click({ timeout: 12_000 })
      await cobroPanel(cajeroPage).getByRole('button', { name: /Efectivo/ }).click()
      await cobroPanel(cajeroPage).getByRole('button', { name: /Cobrar/ }).click()
      // Esperar que el panel cierre confirma que el server action (y el trigger de stock) completaron
      await expect(cobroPanel(cajeroPage)).not.toBeVisible({ timeout: 10_000 })

      // combo_items: prodStockA cantidad=2, prodStockB cantidad=1 (por 1 unidad de combo)
      expect(await getStock(prodStockA.id)).toBe(stockAAntes - CANTIDAD_A_EN_COMBO)
      expect(await getStock(prodStockB.id)).toBe(stockBAntes - CANTIDAD_B_EN_COMBO)
    })
  })
})
