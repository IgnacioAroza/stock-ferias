import { createClient } from '@/lib/supabase/server'
import Caja from './Caja'
import type { Pedido, PedidoCobrado, MetodoPago } from './types'

const PEDIDO_SELECT = `
  id, numero_orden, subtotal, notas, fecha_pedido, created_at,
  vendedor:profiles!vendedor_id(nombre),
  pedido_items(
    id, cantidad, precio_lista, precio_aplicado,
    producto:productos(detalle, codigo),
    variante:producto_variantes(nombre)
  ),
  pedido_descuentos(id, nombre, monto_unitario, cantidad)
`

const COBRADO_SELECT = `
  id, numero_orden, subtotal, total_cobrado, cobrado_at, created_at,
  vendedor:profiles!vendedor_id(nombre),
  metodo_pago:metodos_pago(nombre),
  pedido_items(id)
`

export default async function CajaPage() {
  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]

  const [{ data: pedidos }, { data: cobrados }, { data: metodosPago }] = await Promise.all([
    supabase
      .from('pedidos')
      .select(PEDIDO_SELECT)
      .eq('estado', 'pendiente')
      .order('created_at', { ascending: true }),
    supabase
      .from('pedidos')
      .select(COBRADO_SELECT)
      .eq('estado', 'cobrado')
      .eq('fecha_pedido', today)
      .order('cobrado_at', { ascending: false })
      .limit(8),
    supabase
      .from('metodos_pago')
      .select('id, nombre, ajuste_porcentaje')
      .eq('activo', true)
      .order('orden'),
  ])

  return (
    <Caja
      pedidosIniciales={(pedidos ?? []) as unknown as Pedido[]}
      cobradosIniciales={(cobrados ?? []) as unknown as PedidoCobrado[]}
      metodosPago={(metodosPago ?? []) as MetodoPago[]}
    />
  )
}
