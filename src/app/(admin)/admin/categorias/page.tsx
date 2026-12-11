import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import CategoriasList from './CategoriasList'

export default async function CategoriasPage() {
  await requireRole(['admin'])
  const supabase = await createClient()

  const { data: categorias } = await supabase
    .from('categorias')
    .select('id, nombre, parent_id, orden, icono, activo')
    .order('orden', { ascending: true })

  return <CategoriasList categorias={categorias ?? []} />
}
