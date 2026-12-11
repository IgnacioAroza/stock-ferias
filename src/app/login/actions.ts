'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

type LoginState = { error: string } | null

export async function login(prevState: LoginState, formData: FormData): Promise<LoginState> {
  const supabase = await createClient()

  const usuario = (formData.get('usuario') as string).trim().toLowerCase()
  const email = `${usuario}@stockferias.local`

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: formData.get('password') as string,
  })

  if (error) {
    return { error: 'Usuario o contraseña incorrectos.' }
  }

  // Verificar que el usuario esté activo
  const { data: { user: authUser } } = await supabase.auth.getUser()

  if (!authUser) {
    return { error: 'No pudimos verificar tu cuenta. Intentá de nuevo.' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('activo, negocio_id')
    .eq('id', authUser.id)
    .single()

  // Un fallo de permisos/red (ej. 42501) no debe disfrazarse de "usuario
  // desactivado": distinguir el error real del estado real del usuario.
  if (profileError || !profile) {
    console.error('[login] No se pudo leer profiles:', profileError)
    await supabase.auth.signOut()
    return { error: 'No pudimos verificar tu cuenta. Intentá de nuevo.' }
  }

  if (!profile.activo) {
    await supabase.auth.signOut()
    return { error: 'Tu usuario está desactivado.' }
  }

  // Verificar que el negocio esté activo
  if (profile.negocio_id !== null) {
    const { data: negocio, error: negocioError } = await supabase
      .from('negocios')
      .select('activo')
      .eq('id', profile.negocio_id)
      .single()

    if (negocioError || !negocio) {
      console.error('[login] No se pudo leer negocios:', negocioError)
      await supabase.auth.signOut()
      return { error: 'No pudimos verificar tu cuenta. Intentá de nuevo.' }
    }

    if (!negocio.activo) {
      await supabase.auth.signOut()
      return { error: 'Este negocio está suspendido. Contactá al administrador de la plataforma.' }
    }
  }

  // Revocar sesiones previas del mismo usuario (mantiene la actual)
  await supabase.auth.signOut({ scope: 'others' })

  redirect('/')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
