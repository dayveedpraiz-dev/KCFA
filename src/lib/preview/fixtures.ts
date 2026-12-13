import 'server-only'
import type { CompetitionSettings, Contestant, PublicPaymentAccount } from '@/lib/types'

/**
 * DEVELOPMENT-ONLY design-preview data (see previewDataMode in lib/env.ts).
 * Mirrors supabase/seed.sql exactly: the seven nominees on the official
 * posters, with no categories, biographies or personal names, because the
 * organisers have not supplied them. Never imported by production code paths
 * unless previewDataMode() is on, which it cannot be in a production build.
 */

const NOMINEES: { id: string; slug: string; name: string }[] = [
  { id: 'd7b3f9e2-0000-4000-8000-000000000003', slug: 'davids-frame-hub', name: 'David’s Frame Hub' },
  { id: 'd7b3f9e2-0000-4000-8000-000000000005', slug: 'faves-frame-world', name: 'Fave’s Frame World' },
  { id: 'd7b3f9e2-0000-4000-8000-000000000002', slug: 'favesimagery', name: 'FavesImagery' },
  { id: 'd7b3f9e2-0000-4000-8000-000000000001', slug: 'marys-framework', name: 'Mary’s Framework' },
  { id: 'd7b3f9e2-0000-4000-8000-000000000007', slug: 'meelah-frame-world', name: 'Meelah Frame World' },
  { id: 'd7b3f9e2-0000-4000-8000-000000000006', slug: 'sanky-photo', name: 'Sanky Photo' },
  { id: 'd7b3f9e2-0000-4000-8000-000000000004', slug: 'strongxmedia', name: 'StrongXMedia' },
]

/** Obviously artificial numbers, only with KCFA_PREVIEW_DATA=sample-votes. */
const SAMPLE_VOTES = [120, 45, 310, 45, 88, 0, 205]

export function previewContestants(withSampleVotes: boolean): Contestant[] {
  return NOMINEES.map((n, i) => ({
    ...n,
    real_name: null,
    category_id: null,
    category: null,
    short_description: null,
    bio: null,
    photo_url: `/nominees/${n.slug}.jpg`,
    poster_url: `/posters/${n.slug}.jpg`,
    social_url: null,
    is_active: true,
    is_featured: false,
    sort_order: i + 1,
    total_votes: withSampleVotes ? SAMPLE_VOTES[i]! : 0,
  }))
}

export function previewSettings(): CompetitionSettings {
  return {
    id: 1,
    competition_name: 'KCFA – Kogi Creative Frame Award 2026',
    short_name: 'KCFA 2026',
    tagline: 'Celebrating the frames, faces and creative brands of Kogi State.',
    vote_price: 100,
    min_votes: 1,
    max_votes_per_transaction: 10000,
    // Shown as open so the voting screens can be reviewed. Submitting is
    // impossible in preview mode (no backend).
    voting_open: true,
    voting_starts_at: null,
    voting_closes_at: null,
    results_published: false,
    results_published_at: null,
    announcement: null,
    whatsapp_number: null,
    contact_email: null,
    contact_phone: null,
    instagram_url: null,
    facebook_url: null,
    x_url: null,
    tiktok_url: null,
    youtube_url: null,
    updated_at: new Date(0).toISOString(),
  }
}

/** Same rule as the database: StrongXMedia → Moniepoint, everyone else → OPay. */
export function previewPaymentAccount(contestantId: string): PublicPaymentAccount | null {
  const n = NOMINEES.find((x) => x.id === contestantId)
  if (!n) return null
  return n.slug === 'strongxmedia'
    ? { bank_name: 'Moniepoint', account_number: '9114644158', account_name: 'Solomon Ojonugwa David' }
    : { bank_name: 'OPay', account_number: '8111234190', account_name: 'Omale Armstrong O.' }
}
