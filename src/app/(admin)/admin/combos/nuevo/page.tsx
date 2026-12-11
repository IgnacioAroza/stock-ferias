import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import ComboFormClient from '../ComboFormClient'
import type { ProductoSimple } from '../types'

export default async function NuevoComboPage() {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { data: productos } = await supabase
    .from('productos')
    .select('id, codigo, detalle, tiene_variantes, precio_venta, activo, producto_variantes(id, nombre, precio_venta, activo)')
    .eq('activo', true)
    .order('detalle')

  return (
    <ComboFormClient
      combo={null}
      productos={(productos ?? []) as unknown as ProductoSimple[]}
    />
  )
}
