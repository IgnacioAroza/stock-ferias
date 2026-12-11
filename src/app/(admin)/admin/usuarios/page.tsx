import { requireRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import UsuariosList from './UsuariosList'

type Usuario = {
  id: string
  nombre: string
  email: string
  rol: 'admin' | 'cajero' | 'vendedor'
  activo: boolean
  created_at: string
}

export default async function UsuariosPage() {
  const currentUser = await requireRole(['admin'])

  const admin = createAdminClient()
  const { data } = await admin
    .from('profiles')
    .select('id, nombre, email, rol, activo, created_at')
    .eq('negocio_id', currentUser.negocio_id)
    .order('created_at', { ascending: true })

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
        Gestión de usuarios
      </h1>
      <UsuariosList usuarios={(data ?? []) as Usuario[]} currentUserId={currentUser.id} />
    </div>
  )
}
