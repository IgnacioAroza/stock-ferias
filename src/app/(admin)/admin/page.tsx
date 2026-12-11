import Link from 'next/link'

const MODULES = [
  { href: '/admin/categorias', icon: '🗂️', label: 'Categorías', desc: 'Árbol de categorías', active: true },
  { href: '/admin/productos', icon: '📦', label: 'Productos', desc: 'ABM Productos', active: true },
  { href: '/admin/usuarios', icon: '👥', label: 'Usuarios', desc: 'Gestión de usuarios', active: true },
  { href: '/stock', icon: '📋', label: 'Stock', desc: 'Movimientos de stock', active: true },
  { href: '/metodos-pago', icon: '⚙️', label: 'Configuración', desc: 'Métodos de pago', active: true },
]

export default function AdminPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
        Panel de administración
      </h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {MODULES.map((mod) =>
          mod.active ? (
            <Link
              key={mod.href}
              href={mod.href}
              className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-300 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600"
            >
              <span className="text-2xl">{mod.icon}</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-50">{mod.label}</span>
              <span className="text-xs text-zinc-400 dark:text-zinc-500">{mod.desc}</span>
            </Link>
          ) : (
            <div
              key={mod.label}
              className="flex cursor-not-allowed flex-col gap-2 rounded-xl border border-zinc-100 bg-zinc-50 p-5 opacity-40 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <span className="text-2xl">{mod.icon}</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-50">{mod.label}</span>
              <span className="text-xs text-zinc-400 dark:text-zinc-500">{mod.desc}</span>
            </div>
          )
        )}
      </div>
    </div>
  )
}
