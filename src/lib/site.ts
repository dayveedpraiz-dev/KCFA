export const SITE = {
  org: 'Artistry, Pixels & Frames',
  orgShort: 'APF',
  community: 'APF Community',
  competition: 'KCFA – Kogi Creative Frame Award 2026',
  competitionShort: 'KCFA 2026',
  description:
    'Official voting platform for KCFA – Kogi Creative Frame Award 2026, organised by Artistry, Pixels & Frames (APF Community). Support your favourite nominee at ₦100 per vote.',
} as const

export const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/nominees', label: 'Nominees' },
  { href: '/leaderboard', label: 'Leaderboard' },
  { href: '/how-to-vote', label: 'How to Vote' },
  { href: '/about', label: 'About APF' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
] as const

/**
 * Clearly labelled placeholders for information the organisers have not
 * supplied yet. Shown instead of invented content.
 */
export const PLACEHOLDER = {
  category: 'Category to be announced',
  bio: 'Biography not yet supplied by the organisers.',
  dates: 'Voting dates will be announced by the organisers.',
  contact: 'Contact details will be published by the organisers.',
} as const

/** Receipt upload rules (enforced on the server; mirrored in the UI). */
export const RECEIPT_RULES = {
  maxBytes: 4 * 1024 * 1024,
  accept: 'image/jpeg,image/png,image/webp,application/pdf',
  label: 'JPG, PNG, WEBP or PDF · max 4 MB',
} as const

// 4 MB keeps uploads under Vercel's 4.5 MB request-body limit.
export const PHOTO_RULES = {
  maxBytes: 4 * 1024 * 1024,
  accept: 'image/jpeg,image/png,image/webp',
  label: 'JPG, PNG or WEBP · max 4 MB · portrait 4:5 works best',
} as const

export const QUICK_VOTE_AMOUNTS = [1, 5, 10, 50, 100, 500] as const
