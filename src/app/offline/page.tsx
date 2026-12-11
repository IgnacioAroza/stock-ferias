'use client'

export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-red-500">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
      </div>
      <div>
        <p className="text-lg font-bold text-zinc-100">Sin conexión</p>
        <p className="mt-1 max-w-xs text-sm text-zinc-500">
          No se pudo cargar esta página porque no hay señal de internet. Se va a reintentar
          automáticamente apenas vuelva la conexión.
        </p>
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex h-10 items-center justify-center rounded-full bg-orange-400 px-4 text-sm font-medium text-zinc-900 transition hover:bg-orange-300"
      >
        Reintentar ahora
      </button>
    </main>
  )
}
