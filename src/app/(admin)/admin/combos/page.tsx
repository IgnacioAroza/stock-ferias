import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import CombosList from './CombosList'
import type { Combo } from './types'

export default async function CombosPage() {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { data: combos } = await supabase
    .from('combos')
    .select(`
      id, nombre, precio, foto_url, activo,
      combo_items(id, producto_id, variante_id, cantidad,
        producto:productos(codigo, detalle),
        variante:producto_variantes(nombre))
    `)
    .order('nombre')

  return <CombosList combos={(combos ?? []) as unknown as Combo[]} />
}
