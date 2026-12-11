import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import DescuentoFormClient from '../DescuentoFormClient'
import type { Descuento } from '../types'

export default async function EditarDescuentoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireRole(['admin'])
  const { id } = await params
  const descuentoId = parseInt(id)
  if (isNaN(descuentoId)) notFound()

  const supabase = await createClient()
  const { data: descuento } = await supabase
    .from('descuentos')
    .select('id, codigo, nombre, tipo, valor, activo, orden')
    .eq('id', descuentoId)
    .single()

  if (!descuento) notFound()

  return <DescuentoFormClient descuento={descuento as Descuento} />
}
