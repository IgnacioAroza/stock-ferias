import LoginForm from './LoginForm'

const URL_ERRORS: Record<string, string> = {
  'negocio-suspendido': 'Este negocio fue suspendido. Contactá al administrador de la plataforma.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const urlError = URL_ERRORS[error ?? '']

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <h1 className="mb-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">Sistema de Ventas</h1>
        <p className="mb-7 text-sm text-zinc-500 dark:text-zinc-400">Ingresá para continuar</p>
        <LoginForm urlError={urlError} />
      </div>
    </div>
  )
}
