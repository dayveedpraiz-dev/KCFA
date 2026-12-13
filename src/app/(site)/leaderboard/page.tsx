import { ShieldCheck, Trophy } from 'lucide-react'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LeaderboardFallback } from '@/components/site/home-sections'
import { LiveLeaderboard } from '@/components/site/live-leaderboard'
import { PageHeader } from '@/components/site/page-header'
import { BackendNotice } from '@/components/site/site-chrome'
import { ButtonLink } from '@/components/ui/button'
import { Container, Skeleton } from '@/components/ui/primitives'
import { getCategories, getContestants, getSettings } from '@/lib/data/public'
import { hasPublicData } from '@/lib/env'
import { formatDateTime, getVotingPhase } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Leaderboard',
  description: 'KCFA 2026 rankings. Only verified, approved votes are counted.',
}

/** The vote button only makes sense while voting is open. */
async function HeaderCta() {
  const settings = await getSettings()
  if (getVotingPhase(settings) !== 'open') return null
  return (
    <ButtonLink href="/nominees" variant="vote">
      Vote now
    </ButtonLink>
  )
}

async function ResultsBanner() {
  const settings = await getSettings()
  const phase = getVotingPhase(settings)
  if (phase === 'results') {
    return (
      <div className="mb-10 flex flex-col gap-4 rounded-3xl border border-gold-500/40 bg-gradient-to-r from-gold-500/15 via-gold-500/5 to-transparent p-6 sm:flex-row sm:items-center sm:p-8">
        <Trophy className="size-10 shrink-0 text-gold-300" aria-hidden />
        <div>
          <p className="font-display text-3xl uppercase leading-none">Final results</p>
          <p className="mt-2 text-sm text-mist">
            Voting has ended. These are the official KCFA 2026 results
            {settings.results_published_at ? `, published ${formatDateTime(settings.results_published_at)}` : ''}.
          </p>
        </div>
      </div>
    )
  }
  if (phase === 'closed') {
    return (
      <div className="mb-10 rounded-3xl border border-white/10 bg-ink-850/80 p-6 text-sm text-mist">
        Voting is closed. Remaining payments are being verified, so totals may still change until final results are published.
      </div>
    )
  }
  return null
}

async function Board() {
  const [contestants, categories, settings] = await Promise.all([getContestants(), getCategories(), getSettings()])
  return (
    <LiveLeaderboard
      initial={contestants}
      categories={categories.filter((c) => c.is_active)}
      resultsPublished={settings.results_published}
      variant="full"
    />
  )
}

export default function LeaderboardPage() {
  const configured = hasPublicData()
  return (
    <>
      <PageHeader
        eyebrow="Rankings"
        title="The"
        accent="leaderboard"
        description="Only verified votes count. Rankings update automatically, without refreshing, whenever the organisers approve a payment. Pending and rejected payments are never counted."
      >
        {configured && (
          <Suspense fallback={null}>
            <HeaderCta />
          </Suspense>
        )}
      </PageHeader>
      <section className="py-14">
        <Container>
          {configured ? (
            <>
              <Suspense fallback={null}>
                <ResultsBanner />
              </Suspense>
              <Suspense
                fallback={
                  <div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Skeleton className="h-72 rounded-3xl" />
                      <Skeleton className="h-80 rounded-3xl" />
                      <Skeleton className="h-64 rounded-3xl" />
                    </div>
                    <div className="mt-8">
                      <LeaderboardFallback rows={4} />
                    </div>
                  </div>
                }
              >
                <Board />
              </Suspense>
            </>
          ) : (
            <BackendNotice />
          )}
          <p className="mt-12 flex items-start justify-center gap-2 text-center text-xs text-smoke">
            <ShieldCheck className="size-4 shrink-0 text-gold-400" aria-hidden />
            Every vote shown here is backed by a bank transfer that an administrator has checked and approved.
          </p>
        </Container>
      </section>
    </>
  )
}
