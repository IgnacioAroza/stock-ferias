import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import DescuentosList from './DescuentosList'
import type { Descuento } from './types'

export default async function DescuentosPage() {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { data: descuentos } = await supabase
    .from('descuentos')
    .select('id, codigo, nombre, tipo, valor, activo, orden')
    .order('orden')
    .order('nombre')

  return <DescuentosList descuentos={(descuentos ?? []) as Descuento[]} />
}
