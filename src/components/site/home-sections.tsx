import { ArrowRight, Trophy } from 'lucide-react'
import Link from 'next/link'
import { NomineeCard, NomineePhoto } from '@/components/site/nominee-card'
import { LiveLeaderboard } from '@/components/site/live-leaderboard'
import { PosterDeck } from '@/components/site/poster-deck'
import { Star } from '@/components/site/icons'
import { ButtonLink } from '@/components/ui/button'
import { Countdown } from '@/components/ui/client'
import { Badge, Container, LiveDot, Skeleton } from '@/components/ui/primitives'
import { getCategories, getContestants, getSettings } from '@/lib/data/public'
import { formatDateTime, formatNaira, formatNumber, getVotingPhase, rankContestants } from '@/lib/format'

// ------------------------------------------------------- Hero status
export async function HeroStatus() {
  const settings = await getSettings()
  const phase = getVotingPhase(settings)
  const label =
    phase === 'open'
      ? 'Voting is live'
      : phase === 'not_started'
        ? 'Voting opens soon'
        : phase === 'results'
          ? 'Final results published'
          : 'Voting has closed'
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="inline-flex items-center gap-2 rounded-full border border-ember-500/40 bg-ember-500/10 px-4 py-2">
        {phase === 'open' ? <LiveDot label={label} /> : <span className="text-[0.7rem] font-bold uppercase tracking-[0.25em] text-ember-300">{label}</span>}
      </span>
      <span className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-4 py-2 text-[0.7rem] font-bold uppercase tracking-[0.25em] text-gold-200">
        {formatNaira(settings.vote_price)} per vote
      </span>
    </div>
  )
}

export function HeroStatusFallback() {
  return <Skeleton className="h-10 w-72 rounded-full" />
}

// ---------------------------------------------- Hero poster deck
export async function HeroPosters() {
  const contestants = await getContestants()
  const posters = [...contestants]
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((c) => {
      const src = c.poster_url ?? c.photo_url
      return src ? [{ slug: c.slug, name: c.name, src }] : []
    })
  if (posters.length === 0) return null
  return <PosterDeck posters={posters} priority />
}

// ------------------------------------------------ Hero live top three
export async function HeroTopThree() {
  const [contestants, settings] = await Promise.all([getContestants(), getSettings()])
  // Nothing to rank until the first payment is approved.
  if (!contestants.some((c) => c.total_votes > 0)) return null
  const top = rankContestants(contestants).slice(0, 3)
  return (
    <div className="rounded-2xl border border-gold-500/25 bg-ink-950/80 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.3em] text-gold-300">
          {settings.results_published ? 'Final results' : 'Top nominees'}
        </p>
        {!settings.results_published && <LiveDot label="Live" />}
      </div>
      {top.length === 0 ? (
        <p className="mt-3 text-sm text-mist">Nominees coming soon.</p>
      ) : (
        <ol className="mt-3 space-y-2.5">
          {top.map((c) => (
            <li key={c.id}>
              <Link href={`/nominees/${c.slug}`} className="flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5">
                <span className="w-5 text-center font-display text-lg text-gold-400">{c.total_votes > 0 ? c.rank : '–'}</span>
                <span className="relative size-10 shrink-0 overflow-hidden rounded-lg">
                  <NomineePhoto contestant={c} sizes="40px" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
                <span className="font-display text-base text-gold-200 tabular-nums">{formatNumber(c.total_votes)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <Link href="/leaderboard" className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-white/10 py-2 text-xs font-semibold text-ivory/70 hover:text-gold-200">
        Full leaderboard <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  )
}

// ---------------------------------------------------------- Marquee
export async function NomineeMarquee() {
  const contestants = await getContestants()
  if (contestants.length === 0) return null
  const names = contestants.map((c) => c.name)
  const loop = [...names, ...names, ...names, ...names]
  return (
    <div className="relative overflow-hidden border-y border-gold-500/15 bg-ink-950 py-5" aria-hidden>
      <div className="flex w-max animate-marquee items-center gap-10 whitespace-nowrap">
        {[...loop, ...loop].map((n, i) => (
          <span key={i} className="flex items-center gap-10 font-display text-3xl uppercase tracking-wide text-ivory/80 sm:text-4xl">
            {n}
            <Star className="size-5 text-gold-500" />
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-ink-950 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-ink-950 to-transparent" />
    </div>
  )
}

// ---------------------------------------------------- Stats strip
export async function StatsStrip() {
  const [settings, contestants, categories] = await Promise.all([getSettings(), getContestants(), getCategories()])
  const totalVotes = contestants.reduce((s, c) => s + c.total_votes, 0)
  const stats = [
    { value: formatNumber(contestants.length), label: 'Nominees' },
    (() => {
      const n = categories.filter((c) => c.is_active).length
      return n > 0 ? { value: formatNumber(n), label: 'Categories' } : { value: 'TBA', label: 'Categories' }
    })(),
    { value: formatNumber(totalVotes), label: 'Verified votes' },
    { value: formatNaira(settings.vote_price), label: 'Per vote' },
  ]
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="bg-ink-900 px-5 py-6 text-center">
          <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-smoke">{s.label}</dt>
          <dd className="mt-2 font-display text-4xl text-gold-metal">{s.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function StatsStripFallback() {
  return <Skeleton className="h-[110px] w-full" />
}

// -------------------------------------------------- Countdown band
export async function CountdownBand() {
  const settings = await getSettings()
  const phase = getVotingPhase(settings)
  const target =
    phase === 'not_started' ? settings.voting_starts_at : phase === 'open' ? settings.voting_closes_at : null
  if (!target) return null
  return (
    <section className="relative py-20" data-reveal>
      <Container>
        <div className="relative overflow-hidden rounded-[2rem] border border-gold-500/20 bg-gradient-to-br from-ink-800 via-ink-900 to-ink-950 p-8 sm:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-gold-500/15 blur-3xl" aria-hidden />
          <div className="grid items-center gap-10 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <Badge tone="red">{phase === 'open' ? 'Closing soon' : 'Opening soon'}</Badge>
              <h2 className="mt-4 font-display text-4xl uppercase leading-none sm:text-5xl">
                {phase === 'open' ? 'Voting closes in' : 'Voting opens in'}
              </h2>
              <p className="mt-3 text-sm text-mist">{formatDateTime(target)} · West Africa Time</p>
            </div>
            <div className="lg:col-span-3">
              <Countdown target={target} />
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}

// ------------------------------------------------ Featured nominees
export async function FeaturedNominees() {
  const [contestants, settings] = await Promise.all([getContestants(), getSettings()])
  const ranked = rankContestants(contestants)
  const rankOf = new Map(ranked.map((c) => [c.id, c.rank]))
  const featured = [...contestants]
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order)
    .slice(0, 8)
  const open = getVotingPhase(settings) === 'open'
  if (featured.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
        <Trophy className="mx-auto size-10 text-gold-500/60" aria-hidden />
        <p className="mt-4 font-display text-2xl uppercase">Nominees will be announced soon</p>
      </div>
    )
  }
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {featured.map((c, i) => (
        <NomineeCard key={c.id} contestant={c} rank={rankOf.get(c.id)} votingOpen={open} index={i} />
      ))}
    </div>
  )
}

export function NomineeGridFallback({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-850">
          <Skeleton className="aspect-[4/5] rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------- Leaderboard preview
export async function LeaderboardPreview() {
  const [contestants, settings] = await Promise.all([getContestants(), getSettings()])
  return <LiveLeaderboard initial={contestants} variant="preview" limit={5} resultsPublished={settings.results_published} />
}

export function LeaderboardFallback({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-2xl" />
      ))}
    </div>
  )
}

export function SeeAllLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <ButtonLink href={href} variant="outline" size="md">
      {children} <ArrowRight className="size-4" aria-hidden />
    </ButtonLink>
  )
}
