import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import PdV from './PdV'
import type { Categoria, Producto, Combo, Descuento } from './types'

export default async function VenderPage() {
  const profile = await requireRole(['vendedor', 'admin'])
  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]

  const [{ data: categorias }, { data: productos }, { data: combos }, { data: descuentos }, { count: pedidosHoy }, { data: ultimoPedido }] = await Promise.all([
    supabase
      .from('categorias')
      .select('id, nombre, parent_id, icono, orden')
      .eq('activo', true)
      .order('orden'),
    supabase
      .from('productos')
      .select(`
        id, codigo, detalle, categoria_id, unidad,
        tiene_variantes, precio_venta, stock, foto_url,
        promo_cantidad_minima, promo_tipo, promo_valor, promo_activo,
        producto_variantes(id, nombre, precio_venta, stock, activo, foto_url,
          promo_cantidad_minima, promo_tipo, promo_valor, promo_activo)
      `)
      .eq('activo', true)
      .order('detalle'),
    supabase
      .from('combos')
      .select(`
        id, nombre, precio, foto_url,
        combo_items(producto_id, variante_id, cantidad,
          producto:productos(codigo, detalle, unidad, foto_url, precio_venta, stock),
          variante:producto_variantes(nombre, precio_venta, stock, foto_url))
      `)
      .eq('activo', true)
      .order('nombre'),
    supabase
      .from('descuentos')
      .select('id, codigo, nombre, tipo, valor')
      .eq('activo', true)
      .order('orden')
      .order('nombre'),
    supabase
      .from('pedidos')
      .select('*', { count: 'exact', head: true })
      .eq('vendedor_id', profile.id)
      .eq('fecha_pedido', today)
      .neq('estado', 'cancelado'),
    supabase
      .from('pedidos')
      .select('numero_orden')
      .eq('vendedor_id', profile.id)
      .eq('fecha_pedido', today)
      .neq('estado', 'cancelado')
      .order('numero_orden', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  return (
    <PdV
      vendedorNombre={profile.nombre}
      categorias={(categorias ?? []) as unknown as Categoria[]}
      productos={(productos ?? []) as unknown as Producto[]}
      combos={(combos ?? []) as unknown as Combo[]}
      descuentos={(descuentos ?? []) as unknown as Descuento[]}
      pedidosHoy={pedidosHoy ?? 0}
      ultimaOrdenInicial={ultimoPedido?.numero_orden ?? null}
    />
  )
}
