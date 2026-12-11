'use client'

import { useState } from 'react'
import Button from './Button'

function EditIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 8 10 8a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    </svg>
  )
}

function EyeIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  )
}

const BTN =
  'flex h-7 w-7 items-center justify-center rounded-md transition disabled:opacity-30'

export default function RowActions({
  onEdit,
  activo,
  onToggleActivo,
  onDelete,
  deleteConfirmMessage = '¿Eliminar definitivamente? Esta acción no se puede deshacer.',
  isPending = false,
}: {
  onEdit?: () => void
  activo: boolean
  onToggleActivo: () => void
  onDelete: () => void
  deleteConfirmMessage?: string
  isPending?: boolean
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {onEdit && (
        <button
          type="button"
          title="Editar"
          onClick={onEdit}
          disabled={isPending}
          className={`${BTN} text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200`}
        >
          <EditIcon />
        </button>
      )}
      <button
        type="button"
        title={activo ? 'Desactivar' : 'Activar'}
        onClick={onToggleActivo}
        disabled={isPending}
        className={`${BTN} ${
          activo
            ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
            : 'text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
        }`}
      >
        {activo ? <EyeOffIcon /> : <EyeIcon />}
      </button>
      <button
        type="button"
        title="Eliminar"
        onClick={() => setConfirmOpen(true)}
        disabled={isPending}
        className={`${BTN} text-red-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30`}
      >
        <TrashIcon />
      </button>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-sm text-zinc-100">{deleteConfirmMessage}</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
                Cancelar
              </Button>
              <Button variant="danger" onClick={() => { setConfirmOpen(false); onDelete() }}>
                Eliminar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
