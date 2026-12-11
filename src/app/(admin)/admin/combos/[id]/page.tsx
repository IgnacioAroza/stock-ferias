import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import ComboFormClient from '../ComboFormClient'
import type { Combo, ProductoSimple } from '../types'

export default async function EditarComboPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireRole(['admin'])
  const { id } = await params
  const comboId = parseInt(id)
  if (isNaN(comboId)) notFound()

  const supabase = await createClient()

  const [{ data: combo }, { data: productos }] = await Promise.all([
    supabase
      .from('combos')
      .select(`
        id, nombre, precio, foto_url, activo,
        combo_items(id, producto_id, variante_id, cantidad,
          producto:productos(codigo, detalle),
          variante:producto_variantes(nombre))
      `)
      .eq('id', comboId)
      .single(),
    supabase
      .from('productos')
      .select('id, codigo, detalle, tiene_variantes, precio_venta, activo, producto_variantes(id, nombre, precio_venta, activo)')
      .eq('activo', true)
      .order('detalle'),
  ])

  if (!combo) notFound()

  return (
    <ComboFormClient
      combo={combo as unknown as Combo}
      productos={(productos ?? []) as unknown as ProductoSimple[]}
    />
  )
}
