export type CompetitionSettings = {
  id: number
  competition_name: string
  short_name: string
  tagline: string | null
  vote_price: number
  min_votes: number
  max_votes_per_transaction: number
  voting_open: boolean
  voting_starts_at: string | null
  voting_closes_at: string | null
  results_published: boolean
  results_published_at: string | null
  announcement: string | null
  whatsapp_number: string | null
  contact_email: string | null
  contact_phone: string | null
  instagram_url: string | null
  facebook_url: string | null
  x_url: string | null
  tiktok_url: string | null
  youtube_url: string | null
  updated_at: string
}

export type Category = {
  id: string
  name: string
  slug: string
  description: string | null
  sort_order: number
  is_active: boolean
}

export type CategoryRef = Pick<Category, 'id' | 'name' | 'slug'>

export type Contestant = {
  id: string
  slug: string
  name: string
  real_name: string | null
  category_id: string | null
  short_description: string | null
  bio: string | null
  photo_url: string | null
  /** Official KCFA 2026 nominee poster, when supplied. */
  poster_url: string | null
  social_url: string | null
  is_active: boolean
  is_featured: boolean
  sort_order: number
  total_votes: number
  category: CategoryRef | null
}

export type AdminContestant = Contestant & {
  photo_path: string | null
  poster_path: string | null
  payment_account_id: string | null
  created_at: string
  updated_at: string
}

export type RankedContestant = Contestant & { rank: number }

export type PublicPaymentAccount = {
  bank_name: string
  account_number: string
  account_name: string
}

export type PaymentAccount = PublicPaymentAccount & {
  id: string
  label: string
  is_default: boolean
  is_active: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export type TransactionStatus = 'pending' | 'approved' | 'rejected'

export type VoteTransaction = {
  id: string
  reference_code: string
  bank_reference: string | null
  contestant_id: string
  voter_name: string
  voter_email: string | null
  voter_phone: string | null
  sender_account_name: string | null
  vote_quantity: number
  unit_price: number
  amount: number
  payment_account_id: string
  payment_bank_name: string
  payment_account_number: string
  payment_account_name: string
  receipt_path: string
  receipt_mime_type: string
  receipt_size_bytes: number
  status: TransactionStatus
  submitted_at: string
  reviewed_at: string | null
  reviewed_by: string | null
  review_note: string | null
  approved_at: string | null
  ip_hash: string | null
  user_agent: string | null
  contestant?: { id: string; name: string; slug: string; photo_url: string | null } | null
}

export type AdminRole = 'super_admin' | 'admin'

export type AdminUser = {
  user_id: string
  email: string
  full_name: string | null
  role: AdminRole
  is_active: boolean
  created_at: string
}

export type DashboardStats = {
  contestants_total: number
  contestants_active: number
  total_approved_votes: number
  verified_amount: number
  pending_count: number
  pending_votes: number
  pending_amount: number
  approved_count: number
  rejected_count: number
  submissions_total: number
  today_approved_votes: number
  today_submissions: number
  ledger_consistent: boolean
  daily: { day: string; votes: number; amount: number }[]
}

export type AuditEntry = {
  id: number
  actor_id: string | null
  actor_email: string | null
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown>
  created_at: string
}

export type ActionResult<T = undefined> =
  | ({ ok: true; message?: string } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
