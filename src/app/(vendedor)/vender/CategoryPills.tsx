'use client'

import type { Categoria } from './types'

type Props = {
  categorias: Categoria[]
  selectedId: number | null
  onSelect: (id: number | null) => void
}

const pill = 'shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition'
const active = 'bg-orange-400 text-zinc-900'
const inactive = 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'

function label(cat: Categoria) {
  return cat.icono ? `${cat.icono} ${cat.nombre}` : cat.nombre
}

export default function CategoryPills({ categorias, selectedId, onSelect }: Props) {
  const byId = (id: number) => categorias.find(c => c.id === id) ?? null
  const byParent = (parentId: number | null) =>
    categorias.filter(c => c.parent_id === parentId).sort((a, b) => a.orden - b.orden)

  // Ruta desde la raíz hasta la categoría seleccionada (soporta cualquier profundidad)
  const path: Categoria[] = []
  let current = selectedId !== null ? byId(selectedId) : null
  while (current) {
    path.unshift(current)
    current = current.parent_id !== null ? byId(current.parent_id) : null
  }

  // Una fila por nivel: fila 0 = raíces, fila N = hijas de path[N-1]. Se corta
  // apenas un nivel no tiene hijas (esa es la categoría hoja, ahí se filtra).
  const rows: { items: Categoria[]; backTo: number | null; activeId: number | null }[] = [
    { items: byParent(null), backTo: null, activeId: path[0]?.id ?? null },
  ]
  for (let i = 0; i < path.length; i++) {
    const items = byParent(path[i].id)
    if (items.length === 0) break
    rows.push({ items, backTo: path[i]?.id ?? null, activeId: path[i + 1]?.id ?? null })
  }

  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex gap-2 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => onSelect(row.backTo)}
            className={`${pill} ${row.activeId === null ? active : inactive}`}
          >
            {i === 0 ? 'Todos' : '← Todos'}
          </button>
          {row.items.map(cat => (
            <button
              key={cat.id}
              onClick={() => onSelect(cat.id)}
              className={`${pill} ${row.activeId === cat.id ? active : inactive}`}
            >
              {label(cat)}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
