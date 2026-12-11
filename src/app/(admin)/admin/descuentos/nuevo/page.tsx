import { requireRole } from '@/lib/auth'
import DescuentoFormClient from '../DescuentoFormClient'

export default async function NuevoDescuentoPage() {
  await requireRole(['admin'])
  return <DescuentoFormClient descuento={null} />
}
