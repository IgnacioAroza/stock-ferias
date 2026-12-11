import { requireRole } from '@/lib/auth'
import Sidebar from '@/components/Sidebar'

export default async function CajaLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole(['cajero', 'admin'])

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-950">
      <Sidebar role={profile.rol} userName={profile.nombre} />
      <div className="flex flex-1 flex-col overflow-hidden">
        {children}
      </div>
    </div>
  )
}
