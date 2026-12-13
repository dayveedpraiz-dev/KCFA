import { BadgeCheck, Landmark, ListChecks, ShieldCheck } from 'lucide-react'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FullLogo } from '@/components/brand/logo'
import { PageHeader } from '@/components/site/page-header'
import { ButtonLink } from '@/components/ui/button'
import { Container, Skeleton } from '@/components/ui/primitives'
import { getCategories, getContestants, getSettings } from '@/lib/data/public'
import { hasPublicData } from '@/lib/env'
import { formatDateTime, formatNaira } from '@/lib/format'
import { PLACEHOLDER, SITE } from '@/lib/site'

export const metadata: Metadata = {
  title: 'About APF',
  description: `About ${SITE.org} (${SITE.community}) and ${SITE.competition}.`,
}

/** Clearly marked slot for information the organisers have not supplied. */
function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-4 text-sm leading-relaxed text-smoke">
      <span className="mr-2 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.2em] text-ivory/70">
        To be supplied
      </span>
      {children}
    </p>
  )
}

async function AwardFacts() {
  const [settings, contestants, categories] = await Promise.all([getSettings(), getContestants(), getCategories()])
  const activeCategories = categories.filter((c) => c.is_active)
  const window =
    settings.voting_starts_at || settings.voting_closes_at
      ? [
          settings.voting_starts_at ? `Opens ${formatDateTime(settings.voting_starts_at)}` : null,
          settings.voting_closes_at ? `closes ${formatDateTime(settings.voting_closes_at)} (WAT)` : null,
        ]
          .filter(Boolean)
          .join(', ')
      : PLACEHOLDER.dates
  const facts: { label: string; value: string; muted?: boolean }[] = [
    { label: 'Award', value: settings.competition_name },
    { label: 'Organiser', value: `${SITE.org} (${SITE.community})` },
    { label: 'Nominees', value: `${contestants.length} official nominees` },
    {
      label: 'Categories',
      value: activeCategories.length > 0 ? activeCategories.map((c) => c.name).join(', ') : 'To be announced by the organisers',
      muted: activeCategories.length === 0,
    },
    { label: 'Vote price', value: `${formatNaira(settings.vote_price)} per vote — vote as many times as you like` },
    { label: 'Voting dates', value: window, muted: !settings.voting_starts_at && !settings.voting_closes_at },
    { label: 'Results', value: 'Published on this website’s live leaderboard' },
  ]
  return (
    <dl className="divide-y divide-white/[0.06] overflow-hidden rounded-3xl border border-white/[0.08] bg-ink-850/70">
      {facts.map((f) => (
        <div key={f.label} className="grid gap-1 px-6 py-4 sm:grid-cols-3 sm:gap-6">
          <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.25em] text-gold-400">{f.label}</dt>
          <dd className={f.muted ? 'text-smoke sm:col-span-2' : 'font-semibold text-ivory sm:col-span-2'}>{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About"
        title="Artistry, Pixels"
        accent="& Frames"
        description={`${SITE.community} is the organiser of ${SITE.competition} and of this official voting platform.`}
      />

      <section className="py-16 sm:py-20">
        <Container className="grid gap-12 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex aspect-[4/3] items-center justify-center rounded-3xl border border-gold-500/20 bg-[radial-gradient(ellipse_at_center,rgb(212_175_55/0.12),transparent_70%)] p-10">
              <FullLogo className="w-full max-w-sm" />
            </div>
          </div>
          <div className="space-y-6 lg:col-span-7">
            <h2 className="font-display text-4xl uppercase leading-none">
              About <span className="text-gold-metal">APF</span>
            </h2>
            <p className="text-lg leading-relaxed text-ivory/85">
              {SITE.org} — the {SITE.community} — brings together creatives working in photography, framing and visual
              storytelling. KCFA 2026 is its award for the creative brands of Kogi State.
            </p>
            <Placeholder>
              A fuller introduction to APF — its story, mission and the team behind KCFA 2026 — will appear here once the
              organisers supply it.
            </Placeholder>
          </div>
        </Container>
      </section>

      <section className="border-t border-white/[0.06] py-16 sm:py-20">
        <Container className="grid gap-12 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-4xl uppercase leading-none">
              KCFA <span className="text-gold-metal">2026</span>
            </h2>
            <p className="mt-4 leading-relaxed text-mist">The key facts about the award, updated by the organisers.</p>
          </div>
          <div className="lg:col-span-8">
            {hasPublicData() ? (
              <Suspense fallback={<Skeleton className="h-[26rem] w-full rounded-3xl" />}>
                <AwardFacts />
              </Suspense>
            ) : (
              <Placeholder>Award details will appear when the voting platform is connected.</Placeholder>
            )}
          </div>
        </Container>
      </section>

      <section className="border-t border-white/[0.06] py-16 sm:py-20">
        <Container>
          <h2 className="text-center font-display text-4xl uppercase leading-none">
            How every vote is kept <span className="text-gold-metal">fair</span>
          </h2>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { Icon: Landmark, title: 'One account per nominee', body: 'Each nominee’s voting page shows the single bank account to pay into, taken from the database.' },
              { Icon: ShieldCheck, title: 'Checked by a person', body: 'An administrator matches every transfer to the bank record. A receipt screenshot alone is never enough.' },
              { Icon: ListChecks, title: 'Used once', body: 'Each bank transaction reference can be submitted only once, and each payment can be approved only once.' },
              { Icon: BadgeCheck, title: 'Approved votes only', body: 'The leaderboard counts approved payments only. Pending and rejected payments never add votes.' },
            ].map(({ Icon, title, body }) => (
              <li key={title} className="rounded-2xl border border-white/[0.07] bg-ink-850/70 p-6">
                <Icon className="size-6 text-gold-400" aria-hidden />
                <h3 className="mt-4 font-display text-xl uppercase tracking-wide">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mist">{body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-12 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/nominees" variant="vote" size="lg">
              Meet the nominees
            </ButtonLink>
            <ButtonLink href="/how-to-vote" variant="outline" size="lg">
              How to vote
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  )
}
