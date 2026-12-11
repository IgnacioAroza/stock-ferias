'use client'

import { useState, useEffect, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { crearUsuario, toggleActivo, cambiarPassword, cambiarRol, eliminarUsuario, editarUsuario } from './actions'
import RowActions from '@/components/RowActions'
import Button from '@/components/Button'
import EstadoFiltro from '@/components/EstadoFiltro'

type Rol = 'admin' | 'cajero' | 'vendedor'

type Usuario = {
  id: string
  nombre: string
  email: string
  rol: Rol
  activo: boolean
  created_at: string
}

const ROL_LABELS: Record<Rol, string> = {
  admin: 'Admin',
  cajero: 'Cajero',
  vendedor: 'Vendedor',
}

const ROL_COLORS: Record<Rol, string> = {
  admin: 'border-purple-400/20 bg-purple-400/10 text-purple-400',
  cajero: 'border-blue-400/20 bg-blue-400/10 text-blue-400',
  vendedor: 'border-green-400/20 bg-green-400/10 text-green-400',
}

function RolBadge({ rol }: { rol: Rol }) {
  return (
    <span className={`rounded-md border px-2 py-0.5 text-xs ${ROL_COLORS[rol]}`}>
      {ROL_LABELS[rol]}
    </span>
  )
}

export default function UsuariosList({ usuarios: inicial, currentUserId }: { usuarios: Usuario[], currentUserId: string }) {
  const router = useRouter()
  const [usuarios, setUsuarios] = useState(inicial)
  const [prevInicial, setPrevInicial] = useState(inicial)
  const [modal, setModal] = useState<'nuevo' | 'password' | 'rol' | 'editar' | null>(null)
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<Usuario | null>(null)
  const [estadoFiltro, setEstadoFiltro] = useState<'activos' | 'todos' | 'inactivos'>('activos')
  const [listError, setListError] = useState<string | null>(null)

  // Resincroniza con el server tras un router.refresh() sin pasar por un efecto
  // (ajustar estado durante el render, patrón recomendado por React para esto).
  if (inicial !== prevInicial) {
    setPrevInicial(inicial)
    setUsuarios(inicial)
  }

  useEffect(() => {
    if (!listError) return
    const t = setTimeout(() => setListError(null), 5000)
    return () => clearTimeout(t)
  }, [listError])

  const usuariosFiltrados = useMemo(() => {
    if (estadoFiltro === 'todos') return usuarios
    return usuarios.filter(u => (estadoFiltro === 'activos' ? u.activo : !u.activo))
  }, [usuarios, estadoFiltro])

  const [nombre, setNombre] = useState('')
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [rol, setRol] = useState<Rol>('vendedor')

  const [nuevaPassword, setNuevaPassword] = useState('')
  const [nuevoRol, setNuevoRol] = useState<Rol>('vendedor')

  const [editNombre, setEditNombre] = useState('')
  const [editUsuario, setEditUsuario] = useState('')
  const [editTagConfirmado, setEditTagConfirmado] = useState(false)
  const tagCambio = usuarioSeleccionado
    ? editUsuario.trim().toLowerCase() !== usuarioSeleccionado.email.split('@')[0]
    : false

  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function abrirNuevo() {
    setNombre('')
    setUsuario('')
    setPassword('')
    setRol('vendedor')
    setError(null)
    setModal('nuevo')
  }

  function abrirCambiarPassword(u: Usuario) {
    setUsuarioSeleccionado(u)
    setNuevaPassword('')
    setError(null)
    setModal('password')
  }

  function abrirCambiarRol(u: Usuario) {
    setUsuarioSeleccionado(u)
    setNuevoRol(u.rol)
    setError(null)
    setModal('rol')
  }

  function abrirEditar(u: Usuario) {
    setUsuarioSeleccionado(u)
    setEditNombre(u.nombre)
    setEditUsuario(u.email.split('@')[0])
    setEditTagConfirmado(false)
    setError(null)
    setModal('editar')
  }

  function handleCambiarRol() {
    if (!usuarioSeleccionado) return
    setError(null)
    startTransition(async () => {
      try {
        await cambiarRol(usuarioSeleccionado.id, nuevoRol)
        setUsuarios(prev =>
          prev.map(p => p.id === usuarioSeleccionado.id ? { ...p, rol: nuevoRol } : p)
        )
        cerrarModal()
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  function cerrarModal() {
    setModal(null)
    setUsuarioSeleccionado(null)
    setError(null)
  }

  function handleCrear() {
    if (!nombre.trim() || !usuario.trim() || password.length < 6) return
    setError(null)
    startTransition(async () => {
      try {
        await crearUsuario(nombre.trim(), usuario.trim(), password, rol)
        cerrarModal()
        router.refresh()
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  function handleEditar() {
    if (!usuarioSeleccionado || !editNombre.trim() || !editUsuario.trim()) return
    if (tagCambio && !editTagConfirmado) return
    setError(null)
    startTransition(async () => {
      try {
        await editarUsuario(usuarioSeleccionado.id, editNombre.trim(), editUsuario.trim())
        setUsuarios(prev =>
          prev.map(p => p.id === usuarioSeleccionado.id
            ? { ...p, nombre: editNombre.trim(), email: `${editUsuario.trim().toLowerCase()}@stockferias.local` }
            : p
          )
        )
        cerrarModal()
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  function handleCambiarPassword() {
    if (!usuarioSeleccionado || nuevaPassword.length < 6) return
    setError(null)
    startTransition(async () => {
      try {
        await cambiarPassword(usuarioSeleccionado.id, nuevaPassword)
        cerrarModal()
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  function handleToggle(u: Usuario) {
    startTransition(async () => {
      try {
        await toggleActivo(u.id, !u.activo)
        setUsuarios(prev =>
          prev.map(p => p.id === u.id ? { ...p, activo: !u.activo } : p)
        )
      } catch {
        // revert visual state on error
        setUsuarios(prev => [...prev])
      }
    })
  }

  function handleDelete(u: Usuario) {
    setListError(null)
    startTransition(async () => {
      try {
        await eliminarUsuario(u.id)
        setUsuarios(prev => prev.filter(p => p.id !== u.id))
      } catch (e) {
        setListError((e as Error).message)
      }
    })
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-end gap-3">
        <EstadoFiltro
          value={estadoFiltro}
          onChange={setEstadoFiltro}
          labels={{ activos: 'Activos', todos: 'Todos', inactivos: 'Inactivos' }}
        />
        <Button onClick={abrirNuevo}>+ Nuevo usuario</Button>
      </div>

      {listError && (
        <p className="mb-4 rounded-lg bg-red-950 px-4 py-3 text-sm text-red-400">{listError}</p>
      )}

      <div className="space-y-2">
        {usuariosFiltrados.map(u => (
          <div
            key={u.id}
            className={`flex items-center gap-4 rounded-xl border p-4 transition ${
              u.activo
                ? 'border-zinc-800 bg-zinc-900'
                : 'border-zinc-800/40 bg-zinc-900/40 opacity-50'
            }`}
          >
            {/* Avatar */}
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-orange-400 bg-zinc-800 text-sm font-bold text-orange-400">
              {u.nombre[0]?.toUpperCase()}
            </div>

            {/* Info */}
            <div className="min-w-0 flex-1">
              <p className="font-medium text-zinc-100">{u.nombre}</p>
              <p className="truncate text-xs text-zinc-500">@{u.email.split('@')[0]}</p>
            </div>

            {/* Rol */}
            <RolBadge rol={u.rol} />

            {/* Cambiar rol */}
            <button
              onClick={() => abrirCambiarRol(u)}
              disabled={u.id === currentUserId}
              title={u.id === currentUserId ? 'No podés cambiar tu propio rol' : undefined}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-30"
            >
              Rol
            </button>

            {/* Cambiar contraseña */}
            <button
              onClick={() => abrirCambiarPassword(u)}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
            >
              Contraseña
            </button>

            <RowActions
              onEdit={() => abrirEditar(u)}
              activo={u.activo}
              onToggleActivo={() => handleToggle(u)}
              onDelete={() => handleDelete(u)}
              deleteConfirmMessage={`¿Eliminar a "${u.nombre}" definitivamente? Esta acción no se puede deshacer. Si tiene pedidos o movimientos de stock registrados, se va a rechazar y hay que desactivarlo en su lugar.`}
              isPending={isPending}
            />
          </div>
        ))}
      </div>

      {/* Modal: Nuevo usuario */}
      {modal === 'nuevo' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
            <h2 className="mb-5 text-base font-semibold text-zinc-100">Nuevo usuario</h2>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">Nombre</label>
                <input
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                  placeholder="ej: María García"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Usuario <span className="text-zinc-600">(para iniciar sesión, sin espacios)</span>
                </label>
                <input
                  type="text"
                  value={usuario}
                  onChange={e => setUsuario(e.target.value.replace(/\s/g, ''))}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                  placeholder="ej: maria"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Contraseña <span className="text-zinc-600">(mínimo 6 caracteres)</span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">Rol</label>
                <select
                  value={rol}
                  onChange={e => setRol(e.target.value as Rol)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                >
                  <option value="vendedor">Vendedor</option>
                  <option value="cajero">Cajero</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={cerrarModal}
                disabled={isPending}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
              >
                Cancelar
              </button>
              <Button
                onClick={handleCrear}
                disabled={isPending || !nombre.trim() || !usuario.trim() || password.length < 6}
              >
                {isPending ? 'Creando…' : 'Crear usuario'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Editar usuario */}
      {modal === 'editar' && usuarioSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
            <h2 className="mb-5 text-base font-semibold text-zinc-100">Editar usuario</h2>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">Nombre</label>
                <input
                  value={editNombre}
                  onChange={e => setEditNombre(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Usuario <span className="text-zinc-600">(para iniciar sesión, sin espacios)</span>
                </label>
                <input
                  type="text"
                  value={editUsuario}
                  onChange={e => { setEditUsuario(e.target.value.replace(/\s/g, '')); setEditTagConfirmado(false) }}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                />
              </div>

              {tagCambio && (
                <label className="flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-xs text-amber-300">
                  <input
                    type="checkbox"
                    checked={editTagConfirmado}
                    onChange={e => setEditTagConfirmado(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-amber-400"
                  />
                  <span>
                    Estás cambiando el usuario de inicio de sesión. Esta persona va a tener que
                    entrar con <span className="font-semibold">@{editUsuario.trim().toLowerCase() || '…'}</span> a partir de ahora.
                  </span>
                </label>
              )}

              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={cerrarModal}
                disabled={isPending}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
              >
                Cancelar
              </button>
              <Button
                onClick={handleEditar}
                disabled={isPending || !editNombre.trim() || !editUsuario.trim() || (tagCambio && !editTagConfirmado)}
              >
                {isPending ? 'Guardando…' : 'Guardar'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cambiar rol */}
      {modal === 'rol' && usuarioSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
            <h2 className="mb-1 text-base font-semibold text-zinc-100">Cambiar rol</h2>
            <p className="mb-5 text-xs text-zinc-500">{usuarioSeleccionado.nombre}</p>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">Rol</label>
                <select
                  value={nuevoRol}
                  onChange={e => setNuevoRol(e.target.value as Rol)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                >
                  <option value="vendedor">Vendedor</option>
                  <option value="cajero">Cajero</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={cerrarModal}
                disabled={isPending}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
              >
                Cancelar
              </button>
              <Button
                onClick={handleCambiarRol}
                disabled={isPending || nuevoRol === usuarioSeleccionado.rol}
              >
                {isPending ? 'Guardando…' : 'Guardar'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cambiar contraseña */}
      {modal === 'password' && usuarioSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
            <h2 className="mb-1 text-base font-semibold text-zinc-100">Cambiar contraseña</h2>
            <p className="mb-5 text-xs text-zinc-500">{usuarioSeleccionado.nombre}</p>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Nueva contraseña <span className="text-zinc-600">(mínimo 6 caracteres)</span>
                </label>
                <input
                  type="password"
                  value={nuevaPassword}
                  onChange={e => setNuevaPassword(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-orange-400 focus:outline-none"
                />
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={cerrarModal}
                disabled={isPending}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
              >
                Cancelar
              </button>
              <Button
                onClick={handleCambiarPassword}
                disabled={isPending || nuevaPassword.length < 6}
              >
                {isPending ? 'Guardando…' : 'Guardar'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
