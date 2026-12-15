import 'server-only'
import { createHash, timingSafeEqual } from 'node:crypto'
import { createServiceClient, isServiceRoleConfigured } from '@/lib/supabase/service'

/**
 * One-time setup of the first super admin from the website (/admin/setup).
 *
 * It works only while there is no active super admin, and only with the
 * setup code given to the competition owner. Only a SHA-256 fingerprint of
 * that code is stored here; the code itself is never in the source. Once a
 * super admin exists the page and its action refuse every request, so it can
 * never be used to add more admins (super admins do that from the dashboard).
 */
const SETUP_CODE_SHA256 = 'ec3d796bf44a6703988fff938c3a20dd76a053ef0eead4d543105cb367f6f57c'

export function normalizeSetupCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function setupCodeMatches(code: string): boolean {
  const given = createHash('sha256').update(`kcfa-admin-setup:${normalizeSetupCode(code)}`).digest()
  return timingSafeEqual(given, Buffer.from(SETUP_CODE_SHA256, 'hex'))
}

export type SetupAvailability = 'available' | 'done' | 'not_configured' | 'error'

export async function adminSetupAvailability(): Promise<SetupAvailability> {
  if (!isServiceRoleConfigured()) return 'not_configured'
  try {
    const { count, error } = await createServiceClient()
      .from('admin_users')
      .select('user_id', { count: 'exact', head: true })
      .eq('role', 'super_admin')
      .eq('is_active', true)
    if (error) return 'error'
    return (count ?? 0) > 0 ? 'done' : 'available'
  } catch {
    return 'error'
  }
}
