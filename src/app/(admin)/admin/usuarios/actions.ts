'use server'

import { requireRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export async function crearUsuario(
  nombre: string,
  usuario: string,
  password: string,
  rol: 'admin' | 'cajero' | 'vendedor'
) {
  const adminProfile = await requireRole(['admin'])
  if (!nombre.trim() || !usuario.trim()) throw new Error('Nombre y usuario son requeridos.')
  if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.')
  const admin = createAdminClient()

  const email = `${usuario.trim().toLowerCase()}@stockferias.local`

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error) throw new Error(error.message)

  const { error: profileError } = await admin
    .from('profiles')
    .upsert({ id: data.user.id, nombre, email, rol, negocio_id: adminProfile.negocio_id })

  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id)
    throw new Error(profileError.message)
  }

  revalidatePath('/admin/usuarios')
}

export async function toggleActivo(id: string, activo: boolean) {
  await requireRole(['admin'])
  const admin = createAdminClient()

  const { error } = await admin
    .from('profiles')
    .update({ activo })
    .eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath('/admin/usuarios')
}

export async function cambiarRol(id: string, rol: 'admin' | 'cajero' | 'vendedor') {
  const profile = await requireRole(['admin'])
  if (profile.id === id) throw new Error('No podés cambiar tu propio rol.')
  const admin = createAdminClient()

  const { error } = await admin.from('profiles').update({ rol }).eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/admin/usuarios')
}

export async function cambiarPassword(id: string, password: string) {
  await requireRole(['admin'])
  if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.')
  const admin = createAdminClient()

  const { error } = await admin.auth.admin.updateUserById(id, { password })
  if (error) throw new Error(error.message)
}

export async function editarUsuario(id: string, nombre: string, usuario: string) {
  const adminProfile = await requireRole(['admin'])
  if (!nombre.trim() || !usuario.trim()) throw new Error('Nombre y usuario son requeridos.')
  const admin = createAdminClient()

  const { data: target } = await admin.from('profiles').select('negocio_id, email').eq('id', id).single()
  if (!target || target.negocio_id !== adminProfile.negocio_id) {
    throw new Error('Usuario no encontrado.')
  }

  const nuevoEmail = `${usuario.trim().toLowerCase()}@stockferias.local`
  const emailCambio = nuevoEmail !== target.email

  if (emailCambio) {
    const { error: authError } = await admin.auth.admin.updateUserById(id, { email: nuevoEmail })
    if (authError) {
      if (authError.message.toLowerCase().includes('already') || authError.code === 'email_exists') {
        throw new Error('Ese usuario ya está en uso.')
      }
      throw new Error(authError.message)
    }
  }

  const { error } = await admin
    .from('profiles')
    .update({ nombre: nombre.trim(), email: nuevoEmail })
    .eq('id', id)

  if (error) {
    if (emailCambio) await admin.auth.admin.updateUserById(id, { email: target.email })
    throw new Error(error.code === '23505' ? 'Ese usuario ya está en uso.' : error.message)
  }

  revalidatePath('/admin/usuarios')
}

export async function eliminarUsuario(id: string) {
  const adminProfile = await requireRole(['admin'])
  if (adminProfile.id === id) throw new Error('No podés eliminarte a vos mismo.')
  const admin = createAdminClient()

  const { data: target } = await admin.from('profiles').select('negocio_id').eq('id', id).single()
  if (!target || target.negocio_id !== adminProfile.negocio_id) {
    throw new Error('Usuario no encontrado.')
  }

  const [{ count: pedidosCount }, { count: movCount }] = await Promise.all([
    admin.from('pedidos').select('*', { count: 'exact', head: true }).or(`vendedor_id.eq.${id},cajero_id.eq.${id}`),
    admin.from('movimientos_stock').select('*', { count: 'exact', head: true }).eq('usuario_id', id),
  ])
  if ((pedidosCount ?? 0) > 0 || (movCount ?? 0) > 0) {
    throw new Error('No se puede eliminar: tiene actividad registrada (pedidos o movimientos de stock). Desactivalo en su lugar.')
  }

  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) throw new Error(error.message)
  revalidatePath('/admin/usuarios')
}
