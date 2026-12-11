import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import ProductoFormClient from '../ProductoFormClient'
import type { CategoriaSimple } from '../types'

export default async function NuevoProductoPage() {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { data: categorias } = await supabase
    .from('categorias')
    .select('id, nombre, parent_id, orden, activo')
    .order('orden')

  return (
    <ProductoFormClient
      producto={null}
      categorias={(categorias ?? []) as CategoriaSimple[]}
      movimientos={[]}
    />
  )
}
