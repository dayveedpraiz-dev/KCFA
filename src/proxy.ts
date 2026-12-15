import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Runs before /admin requests: refreshes the Supabase session cookie and
 * sends signed-out visitors to the login page. This is only an early,
 * optimistic gate — every admin page and server action re-checks the
 * session and the admin_users table, and the database enforces RLS.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  // The setup page checks for itself whether it may be used (see lib/admin/setup.ts).
  const isLogin = request.nextUrl.pathname === '/admin/login' || request.nextUrl.pathname === '/admin/setup'
  if (!url || !key) return NextResponse.next()

  let response = NextResponse.next({ request })
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user && !isLogin) {
    const login = request.nextUrl.clone()
    login.pathname = '/admin/login'
    login.search = ''
    const redirect = NextResponse.redirect(login)
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
}
