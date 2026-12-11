import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export type Profile = {
  id: string
  nombre: string
  email: string
  rol: 'admin' | 'vendedor' | 'cajero'
  negocio_id: number | null
}

export async function requireRole(roles: Profile['rol'][]): Promise<Profile> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, nombre, email, rol, activo, negocio_id')
    .eq('id', user.id)
    .eq('activo', true)
    .single()

  if (!profile || !roles.includes(profile.rol)) redirect('/')

  // Si pertenece a un negocio, verificar que ese negocio esté activo
  if (profile.negocio_id !== null) {
    const { data: negocio } = await supabase
      .from('negocios')
      .select('activo')
      .eq('id', profile.negocio_id)
      .single()

    if (!negocio?.activo) {
      await supabase.auth.signOut()
      redirect('/login?error=negocio-suspendido')
    }
  }

  return profile as Profile
}
