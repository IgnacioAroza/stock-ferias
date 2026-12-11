import { test, expect } from '../fixtures'
import { type Page } from '@playwright/test'
import {
  crearCategoriaTest, crearProductoTest, crearDescuentoTest, limpiarDatosTest,
} from '../helpers/db'
import { createClient } from '@supabase/supabase-js'

const PRECIO = 1000
const STOCK_INICIAL = 100

let productoId: number
let productoDetalle: string      // "[TEST] Descuento Prod" — devuelto por el helper (ya prefijado)
let producto2Id: number
let producto2Detalle: string     // "[TEST] Descuento Prod 2"

let descuentoPctId: number
let descuentoPctNombre: string   // porcentaje 10%, usado en los tests de vendedor/servidor/caja
let descuentoFijoId: number
let descuentoFijoNombre: string  // monto_fijo grande ($5000), para el caso de clamp en 0

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// Cancela pendientes de nuestros productos de test para que cada test arranque con carrito/caja limpios
async function cancelarPendientesTest() {
  const db = adminClient()
  const { data: items } = await db
    .from('pedido_items').select('pedido_id').in('producto_id', [productoId, producto2Id])
  if (!items?.length) return
  const ids = [...new Set(items.map((i) => i.pedido_id as string))]
  await db.from('pedidos').update({ estado: 'cancelado' })
    .in('id', ids).eq('estado', 'pendiente')
}

async function getUltimoPedidoDescuento(descuentoId: number) {
  const db = adminClient()
  const { data } = await db
    .from('pedido_descuentos')
    .select('id, pedido_id, nombre, monto_unitario, cantidad')
    .eq('descuento_id', descuentoId)
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data
}

async function getSubtotalPedido(pedidoId: string) {
  const db = adminClient()
  const { data } = await db.from('pedidos').select('subtotal').eq('id', pedidoId).single()
  return data?.subtotal ?? null
}

// ─── Helpers de UI — vendedor (/vender) ────────────────────────────────────────

async function irYAgregarProducto(page: Page, detalleCompleto: string) {
  await page.goto('/vender')
  await page.fill('input[placeholder*="buscar"]', detalleCompleto)
  // ProductCard es un <button> — click directo agrega al carrito
  await page.getByText(detalleCompleto).first().click()
}

// Vuelve a la búsqueda SIN cerrar el pedido (mantiene carrito y descuentos en memoria)
// y agrega otro producto — usado para el test de snapshot congelado.
async function volverYAgregarOtroProducto(page: Page, detalleCompleto: string) {
  await page.getByRole('button', { name: '← Seguir cargando' }).click()
  await page.fill('input[placeholder*="buscar"]', detalleCompleto)
  await page.getByText(detalleCompleto).first().click()
}

async function abrirCarrito(page: Page) {
  await page.getByRole('button', { name: /ver pedido/ }).click()
}

// Botón que despliega la lista de descuentos disponibles dentro del carrito
function pickerToggle(page: Page) {
  return page.getByRole('button', { name: /Agregar descuento \/ promoción/ })
}

// Fila de un descuento disponible dentro del desplegable (contiene el botón pill "Agregar")
function pickerRow(page: Page, nombre: string) {
  return page.locator('div.flex.items-center.justify-between.gap-3.px-4.py-3')
    .filter({ hasText: nombre })
}

// Card del descuento YA aplicado al carrito (DescuentoCartRow) — única con esta clase
// dentro de CartView (DescuentoCard, en la búsqueda principal, es un <button>, no un <div>)
function cartDescuentoCard(page: Page, nombre: string) {
  return page.locator('div[class*="border-violet-400/30"]').filter({ hasText: nombre })
}

async function agregarDescuentoAlCarrito(page: Page, nombre: string) {
  await pickerToggle(page).click()
  await pickerRow(page, nombre).getByRole('button', { name: 'Agregar' }).click()
}

// ─── Helpers de UI — caja (/caja), igual patrón que caja.spec.ts ──────────────

const pendientesButtons = (page: Page) =>
  page.locator('div.rounded-2xl')
    .filter({ has: page.locator('h2', { hasText: 'Pendientes' }) })
    .locator('button')

const cobroPanel = (page: Page) =>
  page.locator('div.fixed.inset-0').filter({ has: page.locator('text=Método de pago') })

// ─── Setup / cleanup ────────────────────────────────────────────────────────────

test.beforeAll(async () => {
  const cat = await crearCategoriaTest('Descuentos Test Cat')

  const prod = await crearProductoTest({
    codigo: 'DESC01', detalle: 'Descuento Prod',
    categoriaId: cat.id, precioVenta: PRECIO, stock: STOCK_INICIAL,
  })
  productoId = prod.id
  productoDetalle = prod.detalle

  const prod2 = await crearProductoTest({
    codigo: 'DESC02', detalle: 'Descuento Prod 2',
    categoriaId: cat.id, precioVenta: 500, stock: STOCK_INICIAL,
  })
  producto2Id = prod2.id
  producto2Detalle = prod2.detalle

  const descPct = await crearDescuentoTest({
    codigo: 'DPCT10', nombre: 'Descuento 10%', tipo: 'porcentaje', valor: 10,
  })
  descuentoPctId = descPct.id
  descuentoPctNombre = descPct.nombre

  const descFijo = await crearDescuentoTest({
    codigo: 'DFIJOGDE', nombre: 'Descuento Fijo Grande', tipo: 'monto_fijo', valor: 5000,
  })
  descuentoFijoId = descFijo.id
  descuentoFijoNombre = descFijo.nombre
})

test.beforeEach(async () => {
  await cancelarPendientesTest()
})

test.afterAll(async () => limpiarDatosTest())

// ─── Tests ──────────────────────────────────────────────────────────────────────

test.describe('Descuentos', () => {
  test.describe('Admin — ABM de descuentos', () => {
    const NOMBRE_CREAR = '[TEST] Descuento ABM Crear'
    const NOMBRE_EDITADO = '[TEST] Descuento ABM Editado'

    test('crear un descuento porcentaje vía UI y aparece en la lista', async ({ adminPage: page }) => {
      await page.goto('/admin/descuentos/nuevo')
      await page.locator('input[placeholder="ej: 2X1LAP"]').fill('ABMCREAR')
      await page.locator('input[placeholder="ej: 2x1 en Lápices Infinitos"]').fill(NOMBRE_CREAR)
      // tipo ya viene en "porcentaje" por default
      await page.locator('input[type="number"]').fill('15')
      await page.getByRole('button', { name: 'guardar cambios' }).click()
      await expect(page).toHaveURL('/admin/descuentos', { timeout: 10_000 })
      // La lista antepone el emoji 🏷️ al nombre (ver DescuentosList.tsx) — sin exact
      // para tolerar ese prefijo, igual que los `tr.filter({ hasText })` de más abajo.
      await expect(page.getByText(NOMBRE_CREAR)).toBeVisible({ timeout: 5_000 })
    })

    test('editar un descuento existente persiste los cambios', async ({ adminPage: page }) => {
      await page.goto('/admin/descuentos')
      await page.fill('input[placeholder="buscar por nombre o código..."]', NOMBRE_CREAR)
      const row = page.locator('tr').filter({ hasText: NOMBRE_CREAR })
      await expect(row).toBeVisible({ timeout: 5_000 })
      await row.getByRole('button', { name: 'Editar' }).click()
      await expect(page).toHaveURL(/\/admin\/descuentos\/\d+$/, { timeout: 5_000 })

      await page.locator('input[placeholder="ej: 2x1 en Lápices Infinitos"]').fill(NOMBRE_EDITADO)
      await page.locator('input[type="number"]').fill('20')
      await page.getByRole('button', { name: 'guardar cambios' }).click()

      await expect(page).toHaveURL('/admin/descuentos', { timeout: 10_000 })
      await expect(page.getByText(NOMBRE_EDITADO)).toBeVisible({ timeout: 5_000 })
    })

    test('activar/desactivar un descuento refleja el estado en la UI', async ({ adminPage: page }) => {
      await page.goto('/admin/descuentos')
      // Cambiar a "Todos" para no perder la fila al desactivarla (el filtro default es "Activos")
      await page.getByRole('button', { name: 'Activos' }).click()
      await page.getByRole('button', { name: 'Todos' }).click()
      await page.fill('input[placeholder="buscar por nombre o código..."]', NOMBRE_EDITADO)

      const row = page.locator('tr').filter({ hasText: NOMBRE_EDITADO })
      await expect(row).toBeVisible({ timeout: 5_000 })

      await row.getByRole('button', { name: 'Desactivar' }).click()
      await expect(row.getByText('inactivo')).toBeVisible({ timeout: 3_000 })

      // exact:true porque "Desactivar" contiene "activar" como substring — sin exact
      // el botón de arriba también matchea {name:'Activar'}.
      await row.getByRole('button', { name: 'Activar', exact: true }).click()
      await expect(row.getByText('inactivo')).not.toBeVisible({ timeout: 3_000 })
    })

    test('no permite guardar un porcentaje mayor a 100 (validación client-side)', async ({ adminPage: page }) => {
      const NOMBRE_INVALIDO = '[TEST] Descuento Invalido Pct'
      await page.goto('/admin/descuentos/nuevo')
      await page.locator('input[placeholder="ej: 2X1LAP"]').fill('ABMBAD')
      await page.locator('input[placeholder="ej: 2x1 en Lápices Infinitos"]').fill(NOMBRE_INVALIDO)
      await page.locator('input[type="number"]').fill('150')
      await page.getByRole('button', { name: 'guardar cambios' }).click()

      // Bloqueado en el cliente: mensaje de error y sin navegación
      await expect(page.getByText('El porcentaje no puede superar 100.')).toBeVisible({ timeout: 3_000 })
      await expect(page).toHaveURL(/\/admin\/descuentos\/nuevo$/)

      // No se persistió
      await page.goto('/admin/descuentos')
      await page.fill('input[placeholder="buscar por nombre o código..."]', NOMBRE_INVALIDO)
      await expect(page.getByText(NOMBRE_INVALIDO, { exact: true })).not.toBeVisible({ timeout: 3_000 })
    })
  })

  test.describe('Vendedor — aplicar descuento al carrito', () => {
    test('agregar un descuento porcentaje calcula el monto sobre el subtotal de productos', async ({ vendedorPage: page }) => {
      await irYAgregarProducto(page, productoDetalle)
      await abrirCarrito(page)
      await agregarDescuentoAlCarrito(page, descuentoPctNombre)

      const card = cartDescuentoCard(page, descuentoPctNombre)
      await expect(card).toBeVisible({ timeout: 3_000 })
      // 1000 * 10% = 100
      await expect(card.locator('span.text-violet-400')).toHaveText(/100,00/)

      // El total del carrito (footer) refleja 1000 - 100 = 900
      const footer = page.locator('div.sticky.bottom-0')
      await expect(footer.locator('span.text-2xl')).toContainText('900,00')
    })

    test('aplicar el mismo descuento una segunda vez acumula cantidad y duplica el monto', async ({ vendedorPage: page }) => {
      await irYAgregarProducto(page, productoDetalle)
      await abrirCarrito(page)
      await pickerToggle(page).click()
      const addBtn = pickerRow(page, descuentoPctNombre).getByRole('button', { name: 'Agregar' })
      await addBtn.click()
      await addBtn.click()

      const card = cartDescuentoCard(page, descuentoPctNombre)
      await expect(card.locator('span.w-6')).toHaveText('2')
      // 100 * 2 = 200
      await expect(card.locator('span.text-violet-400')).toHaveText(/200,00/)
    })

    test('el monto del descuento queda congelado aunque cambie el subtotal después', async ({ vendedorPage: page }) => {
      await irYAgregarProducto(page, productoDetalle)
      await abrirCarrito(page)
      await agregarDescuentoAlCarrito(page, descuentoPctNombre)

      const card = cartDescuentoCard(page, descuentoPctNombre)
      await expect(card.locator('span.text-violet-400')).toHaveText(/100,00/)

      // Agrega OTRO producto al carrito sin cerrar el pedido — el subtotal de productos cambia
      await volverYAgregarOtroProducto(page, producto2Detalle)
      await abrirCarrito(page)

      // El monto del descuento sigue siendo 100 (snapshot congelado), no se recalculó sobre el nuevo subtotal
      await expect(cartDescuentoCard(page, descuentoPctNombre).locator('span.text-violet-400'))
        .toHaveText(/100,00/)
    })

    test('quitar el descuento con ✕ lo elimina del resumen', async ({ vendedorPage: page }) => {
      await irYAgregarProducto(page, productoDetalle)
      await abrirCarrito(page)
      await agregarDescuentoAlCarrito(page, descuentoPctNombre)

      const card = cartDescuentoCard(page, descuentoPctNombre)
      await expect(card).toBeVisible({ timeout: 3_000 })
      await card.getByRole('button', { name: '✕' }).click()
      await expect(card).not.toBeVisible({ timeout: 3_000 })
    })
  })

  test.describe('Envío del pedido con descuento (servidor)', () => {
    test('el pedido enviado persiste pedido_descuentos y el subtotal refleja el descuento', async ({ vendedorPage: page }) => {
      await irYAgregarProducto(page, productoDetalle)
      await abrirCarrito(page)
      await agregarDescuentoAlCarrito(page, descuentoPctNombre)
      await page.getByRole('button', { name: 'Enviar pedido' }).click()
      await expect(page.getByText('N° de orden')).toBeVisible({ timeout: 10_000 })

      const pd = await getUltimoPedidoDescuento(descuentoPctId)
      expect(pd).toBeTruthy()
      expect(pd!.nombre).toBe(descuentoPctNombre)
      expect(pd!.monto_unitario).toBe(100)
      expect(pd!.cantidad).toBe(1)

      const subtotal = await getSubtotalPedido(pd!.pedido_id)
      // 1000 (producto) - 100 (descuento) = 900
      expect(subtotal).toBe(900)
    })

    test('descuento monto_fijo mayor al subtotal deja el subtotal en 0 (clamp), no falla el pedido', async ({ vendedorPage: page }) => {
      await irYAgregarProducto(page, productoDetalle)
      await abrirCarrito(page)
      await agregarDescuentoAlCarrito(page, descuentoFijoNombre)
      await page.getByRole('button', { name: 'Enviar pedido' }).click()
      await expect(page.getByText('N° de orden')).toBeVisible({ timeout: 10_000 })

      const pd = await getUltimoPedidoDescuento(descuentoFijoId)
      expect(pd).toBeTruthy()
      // El monto_unitario persiste sin clamp (snapshot real aplicado): $5000
      expect(pd!.monto_unitario).toBe(5000)

      const subtotal = await getSubtotalPedido(pd!.pedido_id)
      // max(0, 1000 - 5000) = 0 — el pedido no queda en negativo
      expect(subtotal).toBe(0)
    })
  })

  test.describe('Caja — desglose de descuentos', () => {
    test('el CobroPanel muestra el descuento aplicado antes del subtotal/total', async ({ vendedorPage, cajeroPage }) => {
      await irYAgregarProducto(vendedorPage, productoDetalle)
      await abrirCarrito(vendedorPage)
      await agregarDescuentoAlCarrito(vendedorPage, descuentoPctNombre)
      await vendedorPage.getByRole('button', { name: 'Enviar pedido' }).click()
      await expect(vendedorPage.getByText('N° de orden')).toBeVisible({ timeout: 10_000 })

      await cajeroPage.goto('/caja')
      await pendientesButtons(cajeroPage).first().click({ timeout: 12_000 })
      const panel = cobroPanel(cajeroPage)
      await expect(panel).toBeVisible({ timeout: 5_000 })

      await expect(panel.getByText(descuentoPctNombre)).toBeVisible()
      await expect(panel.getByText('100,00')).toBeVisible()

      // El desglose de descuentos aparece antes del bloque de Subtotal/Total
      const panelText = await panel.innerText()
      const idxDescuento = panelText.indexOf(descuentoPctNombre)
      const idxSubtotal = panelText.indexOf('Subtotal')
      expect(idxDescuento).toBeGreaterThan(-1)
      expect(idxSubtotal).toBeGreaterThan(-1)
      expect(idxDescuento).toBeLessThan(idxSubtotal)
    })
  })

  test.describe('Admin — no permite eliminar un descuento con ventas asociadas', () => {
    test('el borrado se rechaza por FK y muestra el error en vez de borrarlo', async ({ adminPage: page }) => {
      // descuentoPctNombre ya tiene ventas registradas (pedido_descuentos) de los tests anteriores
      await page.goto('/admin/descuentos')
      await page.fill('input[placeholder="buscar por nombre o código..."]', descuentoPctNombre)
      const row = page.locator('tr').filter({ hasText: descuentoPctNombre })
      await expect(row).toBeVisible({ timeout: 5_000 })

      await row.getByRole('button', { name: 'Eliminar' }).click()
      const confirmModal = page.locator('div.fixed.inset-0.z-50')
      await expect(confirmModal).toBeVisible({ timeout: 3_000 })
      await confirmModal.getByRole('button', { name: 'Eliminar' }).click()

      await expect(page.getByText(/tiene ventas registradas/)).toBeVisible({ timeout: 5_000 })
      // La fila sigue existiendo — el borrado optimista se revirtió al fallar
      await expect(row).toBeVisible({ timeout: 5_000 })
    })
  })
})
