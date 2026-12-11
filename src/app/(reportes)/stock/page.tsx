import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import StockView from './StockView'

const TIPOS_VALIDOS = ['venta', 'cancelacion_venta', 'ingreso', 'ajuste', 'merma']

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{
    desde?: string
    hasta?: string
    tipo?: string
    producto_id?: string
  }>
}) {
  await requireRole(['admin', 'cajero'])
  const supabase = await createClient()
  const params = await searchParams

  const hayFiltroFecha = !!(params.desde && params.hasta)

  let movQuery = supabase
    .from('movimientos_stock')
    .select(`
      id, created_at, tipo, cantidad, motivo,
      producto:productos(detalle),
      variante:producto_variantes(nombre),
      usuario:profiles(nombre)
    `)
    .order('created_at', { ascending: false })
    .limit(500)

  if (hayFiltroFecha) {
    movQuery = movQuery
      .gte('created_at', `${params.desde}T00:00:00.000Z`)
      .lte('created_at', `${params.hasta}T23:59:59.999Z`)
  }
  if (params.tipo && TIPOS_VALIDOS.includes(params.tipo)) {
    movQuery = movQuery.eq('tipo', params.tipo as (typeof TIPOS_VALIDOS)[number])
  }
  if (params.producto_id) {
    const productoIdNum = Number(params.producto_id)
    if (!isNaN(productoIdNum)) movQuery = movQuery.eq('producto_id', productoIdNum)
  }

  const [movRes, prodRes] = await Promise.all([
    movQuery,
    supabase
      .from('productos')
      .select('id, codigo, detalle, tiene_variantes, stock, foto_url, variantes:producto_variantes(id, nombre, stock, activo, foto_url)')
      .eq('activo', true)
      .order('detalle'),
  ])

  const movimientos = (movRes.data ?? []).map((m) => ({
    id: m.id as number,
    created_at: m.created_at as string,
    tipo: m.tipo as 'venta' | 'cancelacion_venta' | 'ingreso' | 'ajuste' | 'merma',
    cantidad: m.cantidad as number,
    motivo: m.motivo as string | null,
    producto_nombre: (m.producto as unknown as { detalle: string } | null)?.detalle ?? '—',
    variante_nombre: (m.variante as unknown as { nombre: string } | null)?.nombre ?? null,
    usuario_nombre: (m.usuario as unknown as { nombre: string } | null)?.nombre ?? null,
  }))

  const productos = (prodRes.data ?? []).map((p) => {
    const variantes = (p.variantes as { id: number; nombre: string; stock: number; activo: boolean; foto_url: string | null }[]) ?? []
    const stock_total = p.tiene_variantes
      ? variantes.filter((v) => v.activo).reduce((sum, v) => sum + v.stock, 0)
      : (p.stock ?? 0)
    return {
      id: p.id as number,
      codigo: p.codigo as string,
      detalle: p.detalle as string,
      tiene_variantes: p.tiene_variantes as boolean,
      stock: p.stock as number | null,
      foto_url: p.foto_url as string | null,
      variantes,
      stock_total,
    }
  })

  return <StockView movimientos={movimientos} productos={productos} />
}
