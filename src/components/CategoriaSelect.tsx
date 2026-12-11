'use client'

import { flattenConRuta, type CategoriaLike } from '@/lib/categorias'

type CategoriaConEstado = CategoriaLike & { activo: boolean }

export default function CategoriaSelect({
  categorias,
  value,
  onChange,
  categoriaActualId = null,
  categoriaActualNombre = null,
  placeholder = 'Sin categoría',
  className,
}: {
  categorias: CategoriaConEstado[]
  value: string
  onChange: (value: string) => void
  categoriaActualId?: number | null
  categoriaActualNombre?: string | null
  placeholder?: string
  className?: string
}) {
  const activas = categorias.filter(c => c.activo)
  const flat = flattenConRuta(activas)

  const incluirActualInactiva =
    categoriaActualId != null && !activas.some(c => c.id === categoriaActualId)

  const grupos = new Map<string, typeof flat>()
  for (const c of flat) {
    if (!grupos.has(c.raiz)) grupos.set(c.raiz, [])
    grupos.get(c.raiz)!.push(c)
  }

  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={className}>
      <option value="">{placeholder}</option>
      {incluirActualInactiva && (
        <option value={categoriaActualId!.toString()}>
          {categoriaActualNombre ?? 'categoría actual'} (inactiva)
        </option>
      )}
      {[...grupos.entries()].map(([raiz, items]) => (
        <optgroup key={raiz} label={raiz}>
          {items.map(c => (
            <option key={c.id} value={c.id.toString()}>
              {'    '.repeat(c.nivel)}
              {c.nombre}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
