import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import ProductoFormClient from '../ProductoFormClient'
import type { Producto, CategoriaSimple, MovimientoReciente } from '../types'

export default async function EditarProductoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireRole(['admin'])
  const { id } = await params
  const productoId = parseInt(id)
  if (isNaN(productoId)) notFound()

  const supabase = await createClient()

  const [{ data: producto }, { data: categorias }, { data: movimientos }] = await Promise.all([
    supabase
      .from('productos')
      .select(`
        id, codigo, detalle, categoria_id, unidad, costo_unitario,
        tiene_variantes, precio_venta, stock, activo, foto_url,
        promo_cantidad_minima, promo_tipo, promo_valor, promo_activo,
        categorias(nombre),
        producto_variantes(id, nombre, precio_venta, costo_unitario, stock, activo, foto_url,
          promo_cantidad_minima, promo_tipo, promo_valor, promo_activo)
      `)
      .eq('id', productoId)
      .single(),
    supabase
      .from('categorias')
      .select('id, nombre, parent_id, orden, activo')
      .order('orden'),
    supabase
      .from('movimientos_stock')
      .select('id, tipo, cantidad, motivo, created_at, variante:producto_variantes(nombre)')
      .eq('producto_id', productoId)
      .order('created_at', { ascending: false })
      .limit(6),
  ])

  if (!producto) notFound()

  const movimientosConVariante: MovimientoReciente[] = (movimientos ?? []).map(m => ({
    id: m.id,
    tipo: m.tipo,
    cantidad: m.cantidad,
    motivo: m.motivo,
    created_at: m.created_at,
    variante_nombre: (m.variante as unknown as { nombre: string } | null)?.nombre ?? null,
  }))

  return (
    <ProductoFormClient
      producto={producto as unknown as Producto}
      categorias={(categorias ?? []) as CategoriaSimple[]}
      movimientos={movimientosConVariante}
    />
  )
}
