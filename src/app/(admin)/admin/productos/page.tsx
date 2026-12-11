import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import ProductosList from './ProductosList'
import type { Producto, CategoriaSimple } from './types'

export default async function ProductosPage() {
  await requireRole(['admin'])
  const supabase = await createClient()

  const [{ data: productos }, { data: categorias }] = await Promise.all([
    supabase
      .from('productos')
      .select(`
        id, codigo, detalle, categoria_id, unidad, costo_unitario,
        tiene_variantes, precio_venta, stock, activo, foto_url,
        categorias(nombre),
        producto_variantes(id, nombre, precio_venta, costo_unitario, stock, activo, foto_url)
      `)
      .order('codigo'),
    supabase
      .from('categorias')
      .select('id, nombre, parent_id, orden, activo')
      .order('orden'),
  ])

  return (
    <ProductosList
      productos={(productos ?? []) as unknown as Producto[]}
      categorias={(categorias ?? []) as unknown as CategoriaSimple[]}
    />
  )
}
