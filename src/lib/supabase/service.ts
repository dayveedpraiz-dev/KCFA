import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { BackendNotConfiguredError, getSupabasePublicEnv } from '@/lib/env'

/**
 * Service-role client. SERVER ONLY — bypasses row level security.
 * Used for exactly three things:
 *   1. storing a voter's receipt in the private `receipts` bucket,
 *   2. calling submit_vote_transaction() (which re-validates everything),
 *   3. creating auth users for new administrators.
 * The key is never exposed to the browser (no NEXT_PUBLIC_ prefix, and this
 * module imports 'server-only').
 */
/**
 * The server's secret key. SUPABASE_SERVICE_ROLE_KEY is ours; the Vercel
 * Supabase integration also adds SUPABASE_SECRET_KEY (new-style sb_secret_…)
 * next to an old-style JWT service_role key, which stops working once a
 * project switches legacy keys off. So a new-style secret key wins.
 */
export function serviceRoleKey(): string | undefined {
  const candidates = [process.env.SUPABASE_SERVICE_ROLE_KEY, process.env.SUPABASE_SECRET_KEY]
    .map((v) => (v ?? '').trim())
    .filter(Boolean)
  return candidates.find((v) => v.startsWith('sb_secret_')) ?? candidates[0]
}

export function createServiceClient(): SupabaseClient {
  const env = getSupabasePublicEnv()
  const serviceKey = serviceRoleKey()
  if (!env || !serviceKey) throw new BackendNotConfiguredError()
  return createClient(env.url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(serviceRoleKey()) && getSupabasePublicEnv() !== null
}
