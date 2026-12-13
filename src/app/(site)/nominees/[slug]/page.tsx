import { ArrowLeft, ExternalLink } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { NomineeCard, NomineePhoto } from '@/components/site/nominee-card'
import { NomineeLiveStats } from '@/components/site/nominee-live-stats'
import { ShareButtons } from '@/components/site/share-buttons'
import { BackendNotice } from '@/components/site/site-chrome'
import { ButtonLink } from '@/components/ui/button'
import { Alert, Badge, Container, PosterTag, Skeleton } from '@/components/ui/primitives'
import { getContestantBySlug, getContestants, getSettings } from '@/lib/data/public'
import { hasPublicData } from '@/lib/env'
import { formatNaira, getVotingPhase, rankContestants } from '@/lib/format'
import { PLACEHOLDER } from '@/lib/site'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!hasPublicData()) return { title: 'Nominee' }
  const { slug } = await params
  const c = await getContestantBySlug(slug).catch(() => null)
  if (!c) return { title: 'Nominee not found' }
  const description =
    c.short_description ?? `Vote for ${c.name}${c.category ? ` — ${c.category.name}` : ''} at KCFA 2026.`
  return {
    title: `${c.name} — Vote at KCFA 2026`,
    description,
    openGraph: {
      title: `Vote ${c.name} · KCFA 2026`,
      description,
      images: c.poster_url ? [c.poster_url] : c.photo_url ? [c.photo_url] : undefined,
    },
  }
}

async function Profile({ params }: Props) {
  const { slug } = await params
  const [contestant, all, settings] = await Promise.all([getContestantBySlug(slug), getContestants(), getSettings()])
  if (!contestant) notFound()

  const phase = getVotingPhase(settings)
  const open = phase === 'open'
  const ranked = rankContestants(all)
  const rankOf = new Map(ranked.map((c) => [c.id, c.rank]))
  const related = all
    .filter((c) => c.id !== contestant.id && c.category_id && c.category_id === contestant.category_id)
    .slice(0, 4)
  const paragraphs = (contestant.bio ?? '').split(/\n{2,}/).filter((p) => p.trim())

  return (
    <>
      <section className="grain relative overflow-clip">
        <div className="pointer-events-none absolute -right-40 -top-40 size-[40rem] rounded-full bg-gold-500/[0.12] blur-[120px]" aria-hidden />
        <Container className="relative py-10 sm:py-14">
          <Link href="/nominees" className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-gold-200">
            <ArrowLeft className="size-4" aria-hidden /> All nominees
          </Link>
          <div className="mt-8 grid gap-10 grid-cols-1 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <div className="viewfinder relative aspect-[4/5] overflow-hidden rounded-[1.75rem] border border-gold-500/25 shadow-[0_40px_80px_-40px_rgb(212_175_55/0.45)]">
                <NomineePhoto contestant={contestant} sizes="(min-width: 1024px) 40vw, 92vw" priority />
                <div className="absolute left-4 top-4">
                  <PosterTag>Nominee</PosterTag>
                </div>
              </div>
            </div>
            <div className="lg:col-span-7 lg:pt-4">
              {contestant.category ? (
                <Badge tone="gold">{contestant.category.name}</Badge>
              ) : (
                <Badge tone="neutral">{PLACEHOLDER.category}</Badge>
              )}
              <p className="mt-5 text-[0.7rem] font-semibold uppercase tracking-[0.3em] text-smoke">Brand name</p>
              <h1 className="mt-2 font-display text-5xl uppercase leading-[0.92] tracking-tight sm:text-7xl">
                {contestant.name}
              </h1>
              {contestant.real_name && <p className="mt-3 font-serif text-2xl italic text-gold-100/90">{contestant.real_name}</p>}
              {contestant.short_description && (
                <p className="mt-5 max-w-xl text-lg leading-relaxed text-mist">{contestant.short_description}</p>
              )}

              <div className="mt-8 max-w-xl">
                <NomineeLiveStats initial={all} contestantId={contestant.id} />
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                {open ? (
                  <ButtonLink href={`/vote/${contestant.slug}`} variant="vote" size="lg">
                    Vote for {contestant.name}
                  </ButtonLink>
                ) : (
                  <ButtonLink href="/leaderboard" variant="outline" size="lg">
                    View leaderboard
                  </ButtonLink>
                )}
                <p className="text-sm text-smoke">{formatNaira(settings.vote_price)} per vote · bank transfer</p>
              </div>
              {!open && (
                <Alert tone="neutral" className="mt-5 max-w-xl">
                  {phase === 'not_started'
                    ? 'Voting has not opened yet. Check back soon.'
                    : phase === 'results'
                      ? 'Voting has ended and final results have been published.'
                      : 'Voting is currently closed.'}
                </Alert>
              )}

              <div className="mt-8">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-smoke">Rally your supporters</p>
                <ShareButtons path={`/nominees/${contestant.slug}`} text={`Vote for ${contestant.name} at KCFA 2026!`} />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-white/[0.06] py-16">
        <Container className="grid gap-12 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-3xl uppercase text-gold-200">About {contestant.name}</h2>
            <div className="mt-6 space-y-4 text-base leading-relaxed text-ivory/85">
              {paragraphs.length > 0 ? (
                paragraphs.map((p, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ))
              ) : (
                <p className="rounded-2xl border border-dashed border-white/15 px-5 py-4 text-sm text-smoke">{PLACEHOLDER.bio}</p>
              )}
              {contestant.social_url && (
                <a
                  href={contestant.social_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-gold-300 hover:underline"
                >
                  Visit {contestant.name} online <ExternalLink className="size-4" aria-hidden />
                </a>
              )}
            </div>
          </div>
          {contestant.poster_url && (
            <figure className="lg:col-span-5">
              <a
                href={contestant.poster_url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative block aspect-[900/1150] overflow-hidden rounded-2xl border border-gold-500/25 bg-ink-950 shadow-[0_40px_80px_-40px_rgb(212_175_55/0.4)]"
                aria-label={`Open the official KCFA 2026 poster for ${contestant.name} in full size`}
              >
                <Image
                  src={contestant.poster_url}
                  alt={`Official KCFA 2026 nominee poster for ${contestant.name}`}
                  fill
                  sizes="(min-width: 1024px) 34vw, 92vw"
                  className="object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.02]"
                />
              </a>
              <figcaption className="mt-3 text-center text-xs text-smoke">
                Official nominee poster. Always pay into the account shown on this website’s voting page.
              </figcaption>
            </figure>
          )}
        </Container>
      </section>

      {related.length > 0 && (
        <section className="border-t border-white/[0.06] py-16">
          <Container>
            <h2 className="font-display text-3xl uppercase">
              Also in <span className="text-gold-metal">{contestant.category?.name}</span>
            </h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((c, i) => (
                <NomineeCard key={c.id} contestant={c} rank={rankOf.get(c.id)} votingOpen={open} index={i} />
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  )
}

function ProfileFallback() {
  return (
    <Container className="py-14">
      <Skeleton className="h-5 w-32" />
      <div className="mt-8 grid gap-10 grid-cols-1 lg:grid-cols-12">
        <Skeleton className="aspect-[4/5] rounded-[1.75rem] lg:col-span-5" />
        <div className="space-y-5 lg:col-span-7 lg:pt-4">
          <Skeleton className="h-6 w-40 rounded-full" />
          <Skeleton className="h-20 w-3/4" />
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-28 w-full max-w-xl" />
          <Skeleton className="h-14 w-64 rounded-full" />
        </div>
      </div>
    </Container>
  )
}

export default function NomineeProfilePage({ params }: Props) {
  if (!hasPublicData()) {
    return (
      <Container className="py-24">
        <BackendNotice />
      </Container>
    )
  }
  return (
    <Suspense fallback={<ProfileFallback />}>
      <Profile params={params} />
    </Suspense>
  )
}
