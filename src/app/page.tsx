import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function Home() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('rol')
    .eq('id', user.id)
    .single()

  if (!profile) redirect('/login')

  if (profile.rol === 'admin') redirect('/dashboard')
  if (profile.rol === 'vendedor') redirect('/vender')
  if (profile.rol === 'cajero') redirect('/dashboard')

  redirect('/login')
}
