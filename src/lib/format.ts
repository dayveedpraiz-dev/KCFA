import type { CompetitionSettings, Contestant } from '@/lib/types'

const TZ = 'Africa/Lagos'

const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})
const numberFormatter = new Intl.NumberFormat('en-NG')
const compactFormatter = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

/** ₦1,000 — the Naira sign is forced for consistency across browsers. */
export function formatNaira(amount: number): string {
  return nairaFormatter.format(amount).replace(/NGN\s?/, '₦')
}

export function formatNumber(n: number): string {
  return numberFormatter.format(n)
}

export function formatCompact(n: number): string {
  return n < 10000 ? numberFormatter.format(n) : compactFormatter.format(n)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-NG', {
    timeZone: TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-NG', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(iso),
  )
}

/** Value for <input type="datetime-local"> expressed in Lagos time. */
export function toLagosInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`
}

/** Parse a datetime-local value entered in Lagos time (UTC+1, no DST). */
export function fromLagosInputValue(value: string): string | null {
  if (!value) return null
  const d = new Date(`${value}:00+01:00`)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

/** Standard competition ranking (1, 2, 2, 4) by approved votes. */
export function rankContestants<T extends Contestant>(list: T[]): (T & { rank: number })[] {
  const sorted = [...list].sort((a, b) => b.total_votes - a.total_votes || a.name.localeCompare(b.name))
  let lastVotes = -1
  let lastRank = 0
  return sorted.map((c, i) => {
    const rank = c.total_votes === lastVotes ? lastRank : i + 1
    lastVotes = c.total_votes
    lastRank = rank
    return { ...c, rank }
  })
}

export type VotingPhase = 'open' | 'not_started' | 'closed' | 'results'

/**
 * 'closed' means voting has really ended: its closing time has passed
 * (closing running voting from the dashboard records that time). Voting that
 * is switched off but has never closed reads as 'not_started', so the site
 * never tells visitors voting has ended before it has begun.
 */
export function getVotingPhase(settings: CompetitionSettings, now: number = Date.now()): VotingPhase {
  if (settings.results_published) return 'results'
  if (settings.voting_closes_at && now >= new Date(settings.voting_closes_at).getTime()) return 'closed'
  if (!settings.voting_open) return 'not_started'
  if (settings.voting_starts_at && now < new Date(settings.voting_starts_at).getTime()) return 'not_started'
  return 'open'
}

/** True while voting is switched on and its start time (if any) has passed. */
export function votingHasBegun(settings: CompetitionSettings, now: number = Date.now()): boolean {
  return settings.voting_open && (!settings.voting_starts_at || now >= new Date(settings.voting_starts_at).getTime())
}

export function initials(name: string): string {
  return name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}

export function whatsappLink(number: string | null | undefined, text?: string): string | null {
  if (!number) return null
  const digits = number.replace(/\D/g, '')
  if (!digits) return null
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
