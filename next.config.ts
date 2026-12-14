import type { NextConfig } from 'next'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'

/** The project's own Supabase URL (also covers custom domains and local `supabase start`). */
const supabaseUrl = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null
  } catch {
    return null
  }
})()

/** The `role` claim of a legacy Supabase JWT key, or null. */
function jwtRole(value: string): string | null {
  const payload = value.split('.')[1]
  if (!payload) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).role ?? null
  } catch {
    return null
  }
}

/**
 * Build-time settings check. NEXT_PUBLIC_* values are baked into the build,
 * so a Vercel production build made without them used to go live showing
 * "not connected" until someone rebuilt it. Now such a build fails and its
 * log names what is missing, and the previous deployment stays live.
 * Any build that would put a secret key in a public variable is refused.
 * Values are never printed.
 */
function checkBuildSettings() {
  const env = process.env
  const problems: string[] = []

  for (const [name, value] of Object.entries(env)) {
    if (name.startsWith('NEXT_PUBLIC_') && value && (value.startsWith('sb_secret_') || jwtRole(value) === 'service_role')) {
      problems.push(`${name} holds a SECRET key. Put the publishable key there; the secret key belongs only in SUPABASE_SERVICE_ROLE_KEY.`)
    }
  }

  if (env.VERCEL_ENV === 'production') {
    const publicKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!env.NEXT_PUBLIC_SUPABASE_URL) problems.push('NEXT_PUBLIC_SUPABASE_URL is missing.')
    else if (supabaseUrl?.protocol !== 'https:')
      problems.push('NEXT_PUBLIC_SUPABASE_URL is not a valid Project URL (https://<project-ref>.supabase.co).')
    if (!publicKey) problems.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing.')
    if (!env.SUPABASE_SERVICE_ROLE_KEY) problems.push('SUPABASE_SERVICE_ROLE_KEY is missing (needed to accept votes).')
    if ((env.IP_HASH_SALT ?? '').trim().length < 32) problems.push('IP_HASH_SALT is missing or shorter than 32 characters.')
  }

  if (problems.length) {
    throw new Error(
      `KCFA build stopped: fix these in Vercel → Project → Settings → Environment Variables (Production), then redeploy.\n- ${problems.join('\n- ')}`,
    )
  }
}

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
      ...(supabaseUrl && !supabaseUrl.hostname.endsWith('.supabase.co')
        ? [
            {
              protocol: supabaseUrl.protocol.replace(':', '') as 'http' | 'https',
              hostname: supabaseUrl.hostname,
              port: supabaseUrl.port,
              pathname: '/storage/v1/object/public/**',
            },
          ]
        : []),
    ],
    // Only for a local Supabase stack during development (never in production).
    dangerouslyAllowLocalIP:
      process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(supabaseUrl?.hostname ?? ''),
  },
  experimental: {
    serverActions: {
      // Receipts are capped at 4 MB in the app; leave room for multipart overhead.
      bodySizeLimit: '5mb',
    },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ]
  },
}

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) checkBuildSettings()
  return nextConfig
}
