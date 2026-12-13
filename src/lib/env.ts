/**
 * Environment helpers. NEXT_PUBLIC_* values are inlined into the browser
 * bundle at build time, so they are referenced literally here.
 */
export function getSupabasePublicEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return { url, key }
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicEnv() !== null
}

/**
 * Design-preview mode for local development ONLY.
 *
 * When Supabase is not connected, `KCFA_PREVIEW_DATA=1 npm run dev` renders
 * the public pages from the poster nominees (0 votes, no invented details)
 * so layouts can be checked. `KCFA_PREVIEW_DATA=sample-votes` adds clearly
 * labelled sample vote numbers for testing the leaderboard layout.
 * It can never switch on in a production build or when Supabase is set up,
 * and nothing can be submitted while it is on.
 */
export function previewDataMode(): 'off' | 'zero' | 'sample-votes' {
  if (process.env.NODE_ENV !== 'development') return 'off'
  if (getSupabasePublicEnv() !== null) return 'off'
  const v = process.env.KCFA_PREVIEW_DATA
  if (v === '1') return 'zero'
  if (v === 'sample-votes') return 'sample-votes'
  return 'off'
}

/** True when the public pages have data to show (real backend or dev preview). */
export function hasPublicData(): boolean {
  return isSupabaseConfigured() || previewDataMode() !== 'off'
}

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL
  if (explicit) return explicit.replace(/\/$/, '')
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  return 'http://localhost:3000'
}

export class BackendNotConfiguredError extends Error {
  constructor() {
    super(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).',
    )
    this.name = 'BackendNotConfiguredError'
  }
}
