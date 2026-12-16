import { BadgeCheck, Camera, ShieldCheck, Sparkles } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Suspense } from 'react'
import {
  CountdownBand,
  FeaturedNominees,
  HeroPosters,
  HeroStatus,
  HeroStatusFallback,
  HeroTopThree,
  LeaderboardFallback,
  LeaderboardPreview,
  NomineeGridFallback,
  NomineeMarquee,
  SeeAllLink,
  StatsStrip,
  StatsStripFallback,
} from '@/components/site/home-sections'
import { BackendNotice } from '@/components/site/site-chrome'
import { ButtonLink } from '@/components/ui/button'
import { Container, Eyebrow, SectionHeading, Skeleton } from '@/components/ui/primitives'
import { FAQS, VOTE_STEPS } from '@/lib/content'
import { cn } from '@/lib/cn'
import { hasPublicData } from '@/lib/env'

/** The star trophy from the KCFA poster, blended into the black page. */
function HeroTrophy({ className }: { className?: string }) {
  return (
    <div className={cn('relative mx-auto aspect-[476/686] w-full max-w-[22rem] animate-float lg:max-w-none', className)}>
      <div className="absolute inset-[12%] rounded-full bg-gold-400/30 blur-[80px]" aria-hidden />
      <Image
        src="/brand/trophy.jpg"
        alt="KCFA 2026 golden star trophy"
        fill
        sizes="(min-width: 1024px) 38vw, 80vw"
        className="object-contain mix-blend-lighten [mask-image:radial-gradient(ellipse_60%_56%_at_55%_45%,black_50%,transparent_96%)]"
      />
    </div>
  )
}

export default function HomePage() {
  const configured = hasPublicData()
  return (
    <>
      {/* ---------------------------------------------------------- Hero */}
      <section className="grain relative -mt-16 overflow-clip pt-16 sm:-mt-[4.5rem] sm:pt-[4.5rem]">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute -right-40 -top-40 size-[42rem] rounded-full bg-gold-500/[0.13] blur-[120px]" />
          <div className="absolute -left-40 top-1/3 size-[28rem] rounded-full bg-ember-600/[0.08] blur-[120px]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink-900 to-transparent" />
        </div>

        <Container className="relative grid items-center gap-12 pb-16 pt-12 grid-cols-1 lg:grid-cols-12 lg:pb-24 lg:pt-20">
          <div className="lg:col-span-7">
            <Eyebrow>APF Community presents</Eyebrow>
            <h1 className="mt-6">
              <span className="block font-display text-[clamp(5.5rem,17vw,12.5rem)] leading-[0.8] tracking-tight text-gold-metal text-gold-metal-animated">
                KCFA
              </span>
              <span className="mt-3 block font-display text-[clamp(2.1rem,5.6vw,4.7rem)] uppercase leading-[0.92] tracking-tight text-ivory">
                Kogi Creative
                <br />
                Frame Award <span className="text-gold-metal">’26</span>
              </span>
            </h1>
            <p className="mt-6 max-w-xl font-serif text-2xl italic leading-snug text-gold-100/90 sm:text-[1.75rem]">
              Celebrating the frames, faces and creative brands of Kogi State.
            </p>

            <div className="mt-8">
              {configured ? (
                <Suspense fallback={<HeroStatusFallback />}>
                  <HeroStatus />
                </Suspense>
              ) : null}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/nominees" variant="vote" size="lg">
                Vote Now
              </ButtonLink>
              <ButtonLink href="/leaderboard" variant="outline" size="lg">
                Live Leaderboard
              </ButtonLink>
            </div>
            <p className="mt-5 text-xs uppercase tracking-[0.25em] text-smoke">
              ₦100 per vote · Vote as many times as you like · Every payment verified
            </p>
          </div>

          <div className="relative lg:col-span-5">
            {configured ? (
              <>
                <Suspense fallback={<Skeleton className="mx-auto aspect-[900/1150] w-[78%] max-w-[23rem] rounded-[1.1rem]" />}>
                  <HeroPosters />
                </Suspense>
                <div className="relative z-10 mx-auto mt-8 w-full max-w-xs lg:absolute lg:-bottom-2 lg:-left-12 lg:mt-0">
                  <Suspense fallback={null}>
                    <HeroTopThree />
                  </Suspense>
                </div>
              </>
            ) : (
              <HeroTrophy />
            )}
          </div>
        </Container>
        <div className="hatch h-2.5 opacity-80" aria-hidden />
      </section>

      {configured && (
        <Suspense fallback={<div className="h-[74px] border-y border-gold-500/15 bg-ink-950" />}>
          <NomineeMarquee />
        </Suspense>
      )}

      {/* --------------------------------------------------------- Intro */}
      <section className="relative py-24">
        <Container className="grid gap-14 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6" data-reveal>
            <SectionHeading
              eyebrow="About the award"
              title="Where creativity"
              accent="takes the frame"
              description={
                <>
                  <p>
                    KCFA – Kogi Creative Frame Award 2026 is organised by Artistry, Pixels &amp; Frames (APF Community) to
                    celebrate the creative brands of Kogi State.
                  </p>
                  <p className="mt-4">
                    The public votes at ₦100 per vote, and every vote is backed by a bank transfer that an administrator
                    has verified — so the leaderboard reflects genuine support.
                  </p>
                  <p className="mt-6">
                    <Link href="/about" className="font-semibold text-gold-300 underline-offset-4 hover:underline">
                      About APF and the award →
                    </Link>
                  </p>
                </>
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            {[
              { Icon: Camera, title: 'Celebrate craft', body: 'Spotlighting the brands that frame Kogi’s moments, memories and stories.' },
              { Icon: Sparkles, title: 'Community powered', body: 'Organised by the APF Community — creatives honouring creatives.' },
              { Icon: ShieldCheck, title: 'Verified votes', body: 'Votes count only after an administrator confirms the transfer.' },
              { Icon: BadgeCheck, title: 'Transparent results', body: 'A live leaderboard that updates the moment payments are approved.' },
            ].map(({ Icon, title, body }, i) => (
              <div
                key={title}
                data-reveal
                style={{ ['--reveal-delay' as string]: `${i * 90}ms` }}
                className="rounded-2xl border border-white/[0.07] bg-ink-850/70 p-6 transition-colors hover:border-gold-500/30"
              >
                <Icon className="size-6 text-gold-400" aria-hidden />
                <h3 className="mt-4 font-display text-xl uppercase tracking-wide">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mist">{body}</p>
              </div>
            ))}
          </div>
        </Container>
        {configured && (
          <Container className="mt-16" data-reveal>
            <Suspense fallback={<StatsStripFallback />}>
              <StatsStrip />
            </Suspense>
          </Container>
        )}
      </section>

      {configured && (
        <Suspense fallback={null}>
          <CountdownBand />
        </Suspense>
      )}

      {/* ---------------------------------------------- Featured nominees */}
      <section className="relative py-20">
        <Container>
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end" data-reveal>
            <SectionHeading eyebrow="The nominees" title="Meet the" accent="nominees" />
            <SeeAllLink href="/nominees">All nominees</SeeAllLink>
          </div>
          <div className="mt-12">
            {configured ? (
              <Suspense fallback={<NomineeGridFallback />}>
                <FeaturedNominees />
              </Suspense>
            ) : (
              <BackendNotice />
            )}
          </div>
        </Container>
      </section>

      {/* -------------------------------------------------- How to vote */}
      <section className="relative overflow-hidden py-24">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-gold-500/[0.04] to-transparent" aria-hidden />
        <Container className="relative">
          <SectionHeading
            eyebrow="How to vote"
            title="Four steps to"
            accent="back your favourite"
            align="center"
            description="Voting takes about two minutes. You pay by bank transfer and upload your receipt — no card details required."
          />
          <ol className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {VOTE_STEPS.map((s, i) => (
              <li
                key={s.title}
                data-reveal
                style={{ ['--reveal-delay' as string]: `${i * 100}ms` }}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-850 p-7"
              >
                <span className="font-display text-7xl leading-none text-gold-metal opacity-90">0{i + 1}</span>
                <h3 className="mt-6 font-display text-2xl uppercase tracking-wide">{s.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-mist">{s.body}</p>
                <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-gold-500 to-ember-500 transition-transform duration-700 group-hover:scale-x-100" />
              </li>
            ))}
          </ol>
          <div className="mt-10 text-center">
            <Link href="/how-to-vote" className="text-sm font-semibold text-gold-300 underline-offset-4 hover:underline">
              Read the full voting guide →
            </Link>
          </div>
        </Container>
      </section>

      {/* ---------------------------------------------- Leaderboard preview */}
      <section className="relative py-20">
        <Container className="grid gap-12 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5" data-reveal>
            <SectionHeading
              eyebrow="Live leaderboard"
              title="The race"
              accent="right now"
              description="Rankings update automatically whenever a payment is verified. Only approved votes are counted — pending and rejected payments never are."
            />
            <div className="mt-8">
              <SeeAllLink href="/leaderboard">Full leaderboard</SeeAllLink>
            </div>
          </div>
          <div className="lg:col-span-7">
            {configured ? (
              <Suspense fallback={<LeaderboardFallback />}>
                <LeaderboardPreview />
              </Suspense>
            ) : (
              <BackendNotice />
            )}
          </div>
        </Container>
      </section>

      {/* ------------------------------------------------------------ CTA */}
      <section className="py-16">
        <Container>
          <div
            data-reveal
            className="grain relative overflow-hidden rounded-[2rem] border border-gold-500/25 bg-[radial-gradient(ellipse_at_top_right,rgb(212_175_55/0.25),transparent_55%),linear-gradient(135deg,#171717,#050505)] px-8 py-16 text-center sm:px-16"
          >
            <p className="font-serif text-2xl italic text-gold-200">Your vote is their frame of fame.</p>
            <h2 className="mx-auto mt-4 max-w-3xl font-display text-5xl uppercase leading-[0.95] sm:text-7xl">
              Back your favourite <span className="text-gold-metal">creative</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-mist">₦100 per vote. Vote as many times as you like, for as many nominees as you like.</p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <ButtonLink href="/nominees" variant="vote" size="lg">
                Vote Now
              </ButtonLink>
              <ButtonLink href="/track" variant="subtle" size="lg">
                Track my vote
              </ButtonLink>
            </div>
          </div>
        </Container>
      </section>

      {/* ------------------------------------------------------------ FAQ */}
      <section className="py-20">
        <Container className="grid gap-12 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4" data-reveal>
            <SectionHeading eyebrow="Questions" title="Good to" accent="know" />
            <Link href="/faq" className="mt-6 inline-block text-sm font-semibold text-gold-300 underline-offset-4 hover:underline">
              All frequently asked questions →
            </Link>
          </div>
          <div className="space-y-3 lg:col-span-8">
            {FAQS.slice(0, 4).map((f) => (
              <details key={f.q} className="group rounded-2xl border border-white/[0.07] bg-ink-850/70 px-6 py-5 open:border-gold-500/30" data-reveal>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ivory">
                  {f.q}
                  <span className="text-xl text-gold-400 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-mist">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>
    </>
  )
}
