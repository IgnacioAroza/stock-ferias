import { requireRole } from '@/lib/auth'

export default async function VendedorLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['vendedor', 'admin'])
  return <>{children}</>
}
