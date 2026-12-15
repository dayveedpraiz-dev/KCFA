import 'server-only'
import { createSessionClient } from '@/lib/supabase/server'
import type {
  AdminContestant,
  AdminUser,
  AuditEntry,
  Category,
  CompetitionSettings,
  DashboardStats,
  PaymentAccount,
  TransactionStatus,
  VoteTransaction,
} from '@/lib/types'

/**
 * Admin data access. Every query runs as the signed-in user, so row level
 * security only returns rows to active administrators. Callers must still
 * call requireAdminPage()/authorizeAdmin() first for a friendly redirect.
 */

const ADMIN_CONTESTANT_COLUMNS =
  'id, slug, name, real_name, category_id, short_description, bio, photo_url, photo_path, poster_url, poster_path, social_url, payment_account_id, is_active, is_featured, sort_order, total_votes, created_at, updated_at, category:categories(id, name, slug)'

function fail(what: string, error: { message: string }): never {
  throw new Error(`Could not load ${what}: ${error.message}`)
}

function normalizeContestant(row: Record<string, unknown>): AdminContestant {
  const category = Array.isArray(row.category) ? row.category[0] : row.category
  return {
    ...(row as unknown as AdminContestant),
    total_votes: Number(row.total_votes ?? 0),
    category: (category as AdminContestant['category']) ?? null,
  }
}

function normalizeTx(row: Record<string, unknown>): VoteTransaction {
  const contestant = Array.isArray(row.contestant) ? row.contestant[0] : row.contestant
  return {
    ...(row as unknown as VoteTransaction),
    amount: Number(row.amount),
    contestant: (contestant as VoteTransaction['contestant']) ?? null,
  }
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await createSessionClient()
  const { data, error } = await supabase.rpc('admin_dashboard_stats')
  if (error) fail('dashboard statistics', error)
  const d = data as Record<string, unknown>
  const num = (k: string) => Number(d[k] ?? 0)
  return {
    contestants_total: num('contestants_total'),
    contestants_active: num('contestants_active'),
    total_approved_votes: num('total_approved_votes'),
    verified_amount: num('verified_amount'),
    pending_count: num('pending_count'),
    pending_votes: num('pending_votes'),
    pending_amount: num('pending_amount'),
    approved_count: num('approved_count'),
    rejected_count: num('rejected_count'),
    submissions_total: num('submissions_total'),
    today_approved_votes: num('today_approved_votes'),
    today_submissions: num('today_submissions'),
    ledger_consistent: Boolean(d.ledger_consistent),
    daily: ((d.daily as { day: string; votes: number; amount: number }[]) ?? []).map((r) => ({
      day: r.day,
      votes: Number(r.votes),
      amount: Number(r.amount),
    })),
  }
}

export async function getPendingCount(): Promise<number> {
  const supabase = await createSessionClient()
  const { count } = await supabase
    .from('vote_transactions')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')
  return count ?? 0
}

const TX_COLUMNS = '*, contestant:contestants(id, name, slug, photo_url)'

export async function listTransactions(opts: {
  status?: TransactionStatus | 'all'
  q?: string
  contestantId?: string
  page?: number
  pageSize?: number
}): Promise<{ rows: VoteTransaction[]; total: number }> {
  const supabase = await createSessionClient()
  const pageSize = opts.pageSize ?? 25
  const page = Math.max(1, opts.page ?? 1)
  let query = supabase.from('vote_transactions').select(TX_COLUMNS, { count: 'exact' })
  if (opts.status && opts.status !== 'all') query = query.eq('status', opts.status)
  if (opts.contestantId) query = query.eq('contestant_id', opts.contestantId)
  const q = opts.q?.trim().replace(/[%_,()*\\]/g, ' ').trim()
  if (q) {
    const like = `%${q}%`
    query = query.or(
      `reference_code.ilike.${like},bank_reference.ilike.${like},voter_name.ilike.${like},voter_email.ilike.${like},voter_phone.ilike.${like}`,
    )
  }
  // Oldest pending first (a fair queue); everything else newest first.
  query = query.order('submitted_at', { ascending: opts.status === 'pending' })
  const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1)
  if (error) fail('payments', error)
  return { rows: (data ?? []).map((r) => normalizeTx(r as Record<string, unknown>)), total: count ?? 0 }
}

export async function getTransaction(id: string): Promise<VoteTransaction | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const supabase = await createSessionClient()
  const { data, error } = await supabase.from('vote_transactions').select(TX_COLUMNS).eq('id', id).maybeSingle()
  if (error) fail('payment', error)
  return data ? normalizeTx(data as Record<string, unknown>) : null
}

/** Other submissions sharing the same bank reference (fraud signal). */
export async function findSameBankReference(tx: VoteTransaction): Promise<VoteTransaction[]> {
  if (!tx.bank_reference) return []
  const supabase = await createSessionClient()
  const normalized = tx.bank_reference.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  const { data } = await supabase
    .from('vote_transactions')
    .select(TX_COLUMNS)
    .eq('bank_reference_normalized', normalized)
    .neq('id', tx.id)
    .limit(10)
  return (data ?? []).map((r) => normalizeTx(r as Record<string, unknown>))
}

/** Short-lived signed link to a private receipt (admins only, via storage RLS). */
export async function getReceiptUrl(path: string): Promise<string | null> {
  const supabase = await createSessionClient()
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 60 * 10)
  if (error) return null
  return data.signedUrl
}

export async function getReviewerNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return new Map()
  const supabase = await createSessionClient()
  const { data } = await supabase.from('admin_users').select('user_id, email, full_name').in('user_id', unique)
  return new Map((data ?? []).map((a) => [a.user_id as string, (a.full_name as string | null) || (a.email as string)]))
}

export async function listAdminContestants(): Promise<AdminContestant[]> {
  const supabase = await createSessionClient()
  const { data, error } = await supabase
    .from('contestants')
    .select(ADMIN_CONTESTANT_COLUMNS)
    .order('sort_order')
    .order('name')
  if (error) fail('nominees', error)
  return (data ?? []).map((r) => normalizeContestant(r as Record<string, unknown>))
}

export async function getAdminContestant(id: string): Promise<AdminContestant | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const supabase = await createSessionClient()
  const { data, error } = await supabase.from('contestants').select(ADMIN_CONTESTANT_COLUMNS).eq('id', id).maybeSingle()
  if (error) fail('nominee', error)
  return data ? normalizeContestant(data as Record<string, unknown>) : null
}

export async function listAllCategories(): Promise<(Category & { contestant_count: number })[]> {
  const supabase = await createSessionClient()
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, description, sort_order, is_active, contestants(count)')
    .order('sort_order')
    .order('name')
  if (error) fail('categories', error)
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>
    const counts = r.contestants as { count: number }[] | undefined
    return { ...(r as unknown as Category), contestant_count: Number(counts?.[0]?.count ?? 0) }
  })
}

export async function listPaymentAccounts(): Promise<PaymentAccount[]> {
  const supabase = await createSessionClient()
  const { data, error } = await supabase
    .from('payment_accounts')
    .select('*')
    .order('is_default', { ascending: false })
    .order('label')
  if (error) fail('payment accounts', error)
  return (data ?? []) as PaymentAccount[]
}

export async function getAdminSettings(): Promise<CompetitionSettings> {
  const supabase = await createSessionClient()
  const { data, error } = await supabase.from('competition_settings').select('*').eq('id', 1).single()
  if (error) fail('settings', error)
  return data as CompetitionSettings
}

export async function listAdmins(): Promise<AdminUser[]> {
  const supabase = await createSessionClient()
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id, email, full_name, role, is_active, created_at')
    .order('created_at')
  if (error) fail('administrators', error)
  return (data ?? []) as AdminUser[]
}

export async function listAudit(opts: { page?: number; pageSize?: number; action?: string }): Promise<{
  rows: AuditEntry[]
  total: number
}> {
  const supabase = await createSessionClient()
  const pageSize = opts.pageSize ?? 40
  const page = Math.max(1, opts.page ?? 1)
  let query = supabase.from('admin_audit_log').select('*', { count: 'exact' }).order('created_at', { ascending: false })
  if (opts.action) query = query.eq('action', opts.action)
  const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1)
  if (error) fail('audit log', error)
  return { rows: (data ?? []) as AuditEntry[], total: count ?? 0 }
}
