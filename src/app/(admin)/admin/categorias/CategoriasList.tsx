'use client'

import { useState, useEffect, useTransition } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { createCategoria, updateCategoria, toggleActivo, eliminarCategoria, moverCategoria } from './actions'
import { buildTree, type CategoriaTreeNode } from '@/lib/categorias'
import RowActions from '@/components/RowActions'
import Button from '@/components/Button'
import EstadoFiltro from '@/components/EstadoFiltro'

export type Categoria = {
  id: number
  nombre: string
  parent_id: number | null
  orden: number
  icono: string | null
  activo: boolean
}

type CategoriaNode = CategoriaTreeNode<Categoria>

type ModalState =
  | { open: false }
  | { open: true; mode: 'create'; parentId: number | null; parentNombre: string | null }
  | { open: true; mode: 'edit'; categoria: Categoria }

const INPUT =
  'rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:ring-zinc-700'

export default function CategoriasList({ categorias }: { categorias: Categoria[] }) {
  const [modal, setModal] = useState<ModalState>({ open: false })
  const [error, setError] = useState<string | null>(null)
  const [estadoFiltro, setEstadoFiltro] = useState<'activos' | 'todos' | 'inactivos'>('activos')
  const [isPending, startTransition] = useTransition()
  const [activeNode, setActiveNode] = useState<Categoria | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const handleDragStart = (event: DragStartEvent) => {
    const draggedId = Number(String(event.active.id).replace('drag-', ''))
    setActiveNode(categorias.find((c) => c.id === draggedId) ?? null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveNode(null)
    const { active, over } = event
    if (!over) return

    const draggedId = Number(String(active.id).replace('drag-', ''))
    const [zona, targetIdStr] = String(over.id).split('-')
    const targetId = Number(targetIdStr)
    if (draggedId === targetId) return

    const targetNode = categorias.find((c) => c.id === targetId)
    if (!targetNode) return

    let nuevoParentId: number | null
    let nuevoIndice: number

    if (zona === 'inside') {
      nuevoParentId = targetId
      nuevoIndice = categorias.filter((c) => c.parent_id === targetId).length
    } else {
      nuevoParentId = targetNode.parent_id
      const hermanos = categorias
        .filter((c) => c.parent_id === targetNode.parent_id)
        .sort((a, b) => a.orden - b.orden)
      const idxTarget = hermanos.findIndex((c) => c.id === targetId)
      nuevoIndice = zona === 'before' ? idxTarget : idxTarget + 1
    }

    setError(null)
    startTransition(async () => {
      try {
        const resultado = await moverCategoria(draggedId, nuevoParentId, nuevoIndice)
        if (resultado?.error) setError(resultado.error)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al mover la categoría.')
      }
    })
  }

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  const tree = buildTree(categorias)

  const openCreate = (parentId: number | null = null, parentNombre: string | null = null) => {
    setError(null)
    setModal({ open: true, mode: 'create', parentId, parentNombre })
  }

  const openEdit = (categoria: Categoria) => {
    setError(null)
    setModal({ open: true, mode: 'edit', categoria })
  }

  const closeModal = () => setModal({ open: false })

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const nombre = (form.elements.namedItem('nombre') as HTMLInputElement).value.trim()
    const icono = (form.elements.namedItem('icono') as HTMLInputElement).value || null

    if (!modal.open) return
    setError(null)

    if (modal.mode === 'create') {
      const duplicado = categorias.some(
        c => c.nombre.toLowerCase() === nombre.toLowerCase() && c.parent_id === modal.parentId
      )
      if (duplicado) { setError('Ya existe una categoría con ese nombre en este nivel.'); return }
    } else if (modal.mode === 'edit') {
      const duplicado = categorias.some(
        c => c.id !== modal.categoria.id &&
             c.nombre.toLowerCase() === nombre.toLowerCase() &&
             c.parent_id === modal.categoria.parent_id
      )
      if (duplicado) { setError('Ya existe una categoría con ese nombre en este nivel.'); return }
    }

    startTransition(async () => {
      try {
        if (modal.mode === 'create') {
          await createCategoria({ nombre, parent_id: modal.parentId, icono })
        } else if (modal.mode === 'edit') {
          await updateCategoria(modal.categoria.id, { nombre, icono })
        }
        closeModal()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al guardar.')
      }
    })
  }

  const handleToggle = (id: number, activo: boolean) => {
    startTransition(async () => {
      try {
        await toggleActivo(id, activo)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al actualizar.')
      }
    })
  }

  const handleDelete = (id: number) => {
    setError(null)
    startTransition(async () => {
      try {
        await eliminarCategoria(id)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al eliminar.')
      }
    })
  }

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Categorías</h1>
        <div className="flex items-center gap-3">
          <EstadoFiltro
            value={estadoFiltro}
            onChange={setEstadoFiltro}
            labels={{ activos: 'Activas', todos: 'Todas', inactivos: 'Inactivas' }}
          />
          <Button onClick={() => openCreate()} disabled={isPending}>+ Nueva categoría</Button>
        </div>
      </div>

      {error && !modal.open && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </p>
      )}

      {tree.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">No hay categorías todavía.</p>
          <button
            onClick={() => openCreate()}
            className="mt-3 text-sm font-medium text-zinc-600 underline underline-offset-2 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Crear la primera
          </button>
        </div>
      ) : (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
            {tree.map((cat) => (
              <CategoriaRow
                key={cat.id}
                node={cat}
                level={0}
                estadoFiltro={estadoFiltro}
                onEdit={openEdit}
                onAddChild={(id, nombre) => openCreate(id, nombre)}
                onToggle={handleToggle}
                onDelete={handleDelete}
                isPending={isPending}
              />
            ))}
          </div>
          <DragOverlay>
            {activeNode ? (
              <div className="flex items-center gap-2 rounded-lg border border-orange-400 bg-white px-4 py-3 shadow-lg dark:bg-zinc-800">
                {activeNode.icono && <span className="text-lg leading-none">{activeNode.icono}</span>}
                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">{activeNode.nombre}</span>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {tree.length > 0 && (
        <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
          Arrastrá una categoría desde el ícono <span aria-hidden>⠿</span> para reordenarla o soltarla sobre otra para anidarla.
        </p>
      )}

      {/* Modal */}
      {modal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <h3 className="mb-5 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              {modal.mode === 'create' ? 'Nueva categoría' : 'Editar categoría'}
            </h3>

            {modal.mode === 'create' && modal.parentNombre && (
              <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
                Subcategoría de:{' '}
                <span className="font-medium text-zinc-700 dark:text-zinc-200">
                  {modal.parentNombre}
                </span>
              </p>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Nombre *
                </label>
                <input
                  name="nombre"
                  type="text"
                  required
                  maxLength={60}
                  defaultValue={modal.mode === 'edit' ? modal.categoria.nombre : ''}
                  autoFocus
                  className={INPUT}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Ícono{' '}
                  <span className="text-zinc-400 dark:text-zinc-500">(emoji, opcional)</span>
                </label>
                <input
                  name="icono"
                  type="text"
                  maxLength={10}
                  defaultValue={modal.mode === 'edit' ? (modal.categoria.icono ?? '') : ''}
                  placeholder="ej: 📚"
                  className={INPUT}
                />
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isPending}
                  className="rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Cancelar
                </button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? 'Guardando...' : 'Guardar'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}

function matchesFiltro(node: Categoria, estadoFiltro: 'activos' | 'todos' | 'inactivos') {
  if (estadoFiltro === 'todos') return true
  if (estadoFiltro === 'activos') return node.activo
  return !node.activo
}

function CategoriaRow({
  node,
  level,
  estadoFiltro,
  onEdit,
  onAddChild,
  onToggle,
  onDelete,
  isPending,
}: {
  node: CategoriaNode
  level: number
  estadoFiltro: 'activos' | 'todos' | 'inactivos'
  onEdit: (cat: Categoria) => void
  onAddChild: (id: number, nombre: string) => void
  onToggle: (id: number, activo: boolean) => void
  onDelete: (id: number) => void
  isPending: boolean
}) {
  const visible = matchesFiltro(node, estadoFiltro)

  const { attributes, listeners, setNodeRef: setDragRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: `drag-${node.id}`,
  })
  const { setNodeRef: setBeforeRef, isOver: isOverBefore } = useDroppable({ id: `before-${node.id}` })
  const { setNodeRef: setInsideRef, isOver: isOverInside } = useDroppable({ id: `inside-${node.id}` })
  const { setNodeRef: setAfterRef, isOver: isOverAfter } = useDroppable({ id: `after-${node.id}` })

  return (
    <>
      {visible && (
        <div className="flex flex-col">
          <div
            ref={setBeforeRef}
            className={`h-2 shrink-0 transition ${isOverBefore ? 'bg-orange-400' : 'bg-transparent'}`}
          />
          <div
            ref={(el) => {
              setDragRef(el)
              setInsideRef(el)
            }}
            className={`flex items-center gap-3 border-b border-zinc-100 px-4 py-3 last:border-b-0 dark:border-zinc-800 ${
              !node.activo ? 'opacity-50' : ''
            } ${isDragging ? 'opacity-30' : ''} ${
              isOverInside ? 'bg-orange-50 ring-2 ring-inset ring-orange-400 dark:bg-orange-950/20' : ''
            }`}
          >
            <button
              ref={setActivatorNodeRef}
              {...(!isPending ? listeners : {})}
              {...attributes}
              disabled={isPending}
              style={{ touchAction: 'none' }}
              className="shrink-0 cursor-grab select-none rounded px-1 py-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600 active:cursor-grabbing disabled:cursor-default disabled:opacity-30 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
              aria-label={`Arrastrar ${node.nombre}`}
            >
              ⠿
            </button>

            {level > 0 && <div style={{ width: level * 20 }} className="shrink-0" />}

            <div className="flex min-w-0 flex-1 items-center gap-2">
            {node.icono && <span className="text-lg leading-none">{node.icono}</span>}
            <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-50">
              {node.nombre}
            </span>
            {node.children.length > 0 && (
              <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                {node.children.length}
              </span>
            )}
            {!node.activo && (
              <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
                inactiva
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {level < 2 && (
              <button
                onClick={() => onAddChild(node.id, node.nombre)}
                disabled={isPending}
                className="rounded-md px-2 py-1.5 text-xs text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600 disabled:opacity-30 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
              >
                + Sub
              </button>
            )}
            <RowActions
              onEdit={() => onEdit(node)}
              activo={node.activo}
              onToggleActivo={() => onToggle(node.id, !node.activo)}
              onDelete={() => onDelete(node.id)}
              deleteConfirmMessage={`¿Eliminar "${node.nombre}" definitivamente? Esta acción no se puede deshacer. Si tiene productos o subcategorías asignadas, se va a rechazar y hay que desactivarla en su lugar.`}
              isPending={isPending}
            />
          </div>
          </div>
          <div
            ref={setAfterRef}
            className={`h-2 shrink-0 transition ${isOverAfter ? 'bg-orange-400' : 'bg-transparent'}`}
          />
        </div>
      )}

      {node.children.map((child) => (
        <CategoriaRow
          key={child.id}
          node={child}
          level={level + 1}
          estadoFiltro={estadoFiltro}
          onEdit={onEdit}
          onAddChild={onAddChild}
          onToggle={onToggle}
          onDelete={onDelete}
          isPending={isPending}
        />
      ))}
    </>
  )
}
