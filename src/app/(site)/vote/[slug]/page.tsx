import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { BackendNotice } from '@/components/site/site-chrome'
import { ButtonLink } from '@/components/ui/button'
import { Container, Skeleton } from '@/components/ui/primitives'
import { VoteFlow } from '@/components/vote/vote-flow'
import { getContestantBySlug, getPaymentAccountFor, getSettings } from '@/lib/data/public'
import { hasPublicData, previewDataMode } from '@/lib/env'
import { formatDateTime, getVotingPhase, whatsappLink } from '@/lib/format'
import { isServiceRoleConfigured } from '@/lib/supabase/service'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!hasPublicData()) return { title: 'Vote' }
  const { slug } = await params
  const c = await getContestantBySlug(slug).catch(() => null)
  return {
    title: c ? `Vote for ${c.name}` : 'Vote',
    robots: { index: false },
  }
}

function Notice({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-ink-850/80 p-8 text-center sm:p-12">
      <h2 className="font-display text-4xl uppercase leading-none">{title}</h2>
      <div className="mt-4 leading-relaxed text-mist">{children}</div>
      {actions && <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">{actions}</div>}
    </div>
  )
}

async function VoteLoader({ params }: Props) {
  const { slug } = await params
  const [contestant, settings] = await Promise.all([getContestantBySlug(slug), getSettings()])
  if (!contestant) notFound()

  const back = (
    <Link href={`/nominees/${contestant.slug}`} className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-gold-200">
      <ArrowLeft className="size-4" aria-hidden /> {contestant.name}
    </Link>
  )

  const phase = getVotingPhase(settings)
  if (phase !== 'open') {
    return (
      <>
        {back}
        <div className="mt-10">
          <Notice
            title={phase === 'not_started' ? 'Voting opens soon' : phase === 'results' ? 'Results are out' : 'Voting is closed'}
            actions={
              <>
                <ButtonLink href="/leaderboard" variant="gold">
                  View leaderboard
                </ButtonLink>
                <ButtonLink href="/nominees" variant="subtle">
                  All nominees
                </ButtonLink>
              </>
            }
          >
            {phase === 'not_started' && settings.voting_starts_at ? (
              <p>Voting starts on {formatDateTime(settings.voting_starts_at)}. Please do not send any payment before then.</p>
            ) : phase === 'not_started' ? (
              <p>Voting has not opened yet. Please do not send any payment until it opens.</p>
            ) : phase === 'results' ? (
              <p>Voting has ended and the final results have been published. Thank you for taking part!</p>
            ) : (
              <p>New votes are not being accepted right now. Please do not send any payment.</p>
            )}
          </Notice>
        </div>
      </>
    )
  }

  // The account is resolved in the database: a nominee with an explicit
  // assignment only ever gets that account, never the default.
  const account = await getPaymentAccountFor(contestant.id)
  const preview = previewDataMode() !== 'off'
  if (!account || (!preview && !isServiceRoleConfigured())) {
    const wa = whatsappLink(settings.whatsapp_number, `Hello, I want to vote for ${contestant.name} on KCFA 2026.`)
    return (
      <>
        {back}
        <div className="mt-10">
          <Notice
            title="Payment details unavailable"
            actions={
              wa ? (
                <ButtonLink href={wa} target="_blank" rel="noopener noreferrer" variant="gold">
                  Contact the organisers
                </ButtonLink>
              ) : undefined
            }
          >
            <p>
              Payment details for {contestant.name} are temporarily unavailable. Please do not send money until this page shows
              the account to pay into.
            </p>
          </Notice>
        </div>
      </>
    )
  }

  return (
    <>
      {back}
      <div className="mt-6">
        <VoteFlow
          contestant={{
            id: contestant.id,
            slug: contestant.slug,
            name: contestant.name,
            photo_url: contestant.photo_url,
            categoryName: contestant.category?.name ?? null,
          }}
          account={account}
          price={settings.vote_price}
          minVotes={settings.min_votes}
          maxVotes={settings.max_votes_per_transaction}
          preview={preview}
        />
      </div>
    </>
  )
}

function VoteFallback() {
  return (
    <>
      <Skeleton className="h-5 w-40" />
      <div className="mt-6 grid gap-8 grid-cols-1 lg:grid-cols-12">
        <Skeleton className="h-64 rounded-3xl lg:col-span-4 lg:h-[34rem]" />
        <div className="space-y-5 lg:col-span-8">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-14 w-2/3" />
          <Skeleton className="h-80 w-full rounded-3xl" />
        </div>
      </div>
    </>
  )
}

export default function VotePage({ params }: Props) {
  return (
    <section className="grain relative min-h-[70vh] overflow-clip">
      <div className="pointer-events-none absolute -right-40 -top-40 size-[36rem] rounded-full bg-gold-500/[0.1] blur-[120px]" aria-hidden />
      <Container className="relative py-10 sm:py-14">
        {hasPublicData() ? (
          <Suspense fallback={<VoteFallback />}>
            <VoteLoader params={params} />
          </Suspense>
        ) : (
          <BackendNotice />
        )}
      </Container>
    </section>
  )
}
