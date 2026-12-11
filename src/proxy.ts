import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const SESSION_TIMEOUT_DAYS = 3
const LAST_ACTIVE_COOKIE = 'last_active'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user: Awaited<ReturnType<typeof supabase.auth.getUser>>['data']['user']
  try {
    const { data } = await supabase.auth.getUser()
    user = data.user
  } catch {
    return supabaseResponse
  }

  const { pathname } = request.nextUrl

  // Rutas públicas
  if (pathname.startsWith('/login')) {
    if (user) return NextResponse.redirect(new URL('/', request.url))
    return supabaseResponse
  }

  // Fallback offline del service worker: debe poder precachearse y servirse sin sesión
  if (pathname === '/offline') {
    return supabaseResponse
  }

  // Redirigir a login si no hay sesión
  if (!user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Verificar inactividad: si la última actividad fue hace más de SESSION_TIMEOUT_DAYS días, cerrar sesión
  const lastActive = request.cookies.get(LAST_ACTIVE_COOKIE)?.value
  if (lastActive) {
    const daysSinceActive = (Date.now() - Number(lastActive)) / (1000 * 60 * 60 * 24)
    if (daysSinceActive > SESSION_TIMEOUT_DAYS) {
      await supabase.auth.signOut()
      const response = NextResponse.redirect(new URL('/login', request.url))
      response.cookies.delete(LAST_ACTIVE_COOKIE)
      return response
    }
  }

  // Renovar la cookie de actividad en cada request
  supabaseResponse.cookies.set(LAST_ACTIVE_COOKIE, String(Date.now()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TIMEOUT_DAYS * 24 * 60 * 60,
  })

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
