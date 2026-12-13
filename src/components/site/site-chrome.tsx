import { Mail, Phone } from 'lucide-react'
import Link from 'next/link'
import { FullLogo } from '@/components/brand/logo'
import { ChatIcon, FacebookIcon, InstagramIcon, TiktokIcon, XIcon, YoutubeIcon } from '@/components/site/icons'
import { Container } from '@/components/ui/primitives'
import { getSettings } from '@/lib/data/public'
import { hasPublicData, previewDataMode } from '@/lib/env'
import { formatDateTime, getVotingPhase, whatsappLink } from '@/lib/format'
import { NAV_LINKS, SITE } from '@/lib/site'
import type { CompetitionSettings } from '@/lib/types'

async function loadSettings(): Promise<CompetitionSettings | null> {
  if (!hasPublicData()) return null
  try {
    return await getSettings()
  } catch {
    return null
  }
}

// ------------------------------------------------------------ Footer
export async function SiteFooterLoader() {
  const settings = await loadSettings()
  return <SiteFooter settings={settings} />
}

export function SiteFooter({ settings }: { settings: CompetitionSettings | null }) {
  const wa = whatsappLink(settings?.whatsapp_number, 'Hello APF, I have a question about KCFA 2026 voting.')
  const socials = [
    { href: settings?.instagram_url, label: 'Instagram', Icon: InstagramIcon },
    { href: settings?.facebook_url, label: 'Facebook', Icon: FacebookIcon },
    { href: settings?.x_url, label: 'X (Twitter)', Icon: XIcon },
    { href: settings?.tiktok_url, label: 'TikTok', Icon: TiktokIcon },
    { href: settings?.youtube_url, label: 'YouTube', Icon: YoutubeIcon },
  ].filter((s) => Boolean(s.href)) as { href: string; label: string; Icon: typeof InstagramIcon }[]

  return (
    <footer className="relative mt-24 border-t border-gold-500/10 bg-ink-950">
      <div className="hatch-gold h-2 opacity-60" aria-hidden />
      <Container className="grid grid-cols-1 gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <FullLogo className="w-60" />
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-mist">
            {SITE.competition} is organised by {SITE.org} ({SITE.community}) to celebrate the creative brands shaping
            photography, framing and visual storytelling in Kogi State.
          </p>
          {socials.length > 0 && (
            <div className="mt-6 flex gap-2">
              {socials.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="inline-flex size-10 items-center justify-center rounded-full border border-white/10 text-ivory/70 transition-colors hover:border-gold-500/50 hover:text-gold-300"
                >
                  <Icon className="size-[18px]" />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="md:col-span-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">Explore</h3>
          <ul className="mt-5 space-y-3 text-sm">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-ivory/70 transition-colors hover:text-gold-200">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/track" className="text-ivory/70 transition-colors hover:text-gold-200">
                Track My Vote
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">Legal</h3>
          <ul className="mt-5 space-y-3 text-sm">
            <li>
              <Link href="/terms" className="text-ivory/70 transition-colors hover:text-gold-200">
                Terms &amp; Conditions
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="text-ivory/70 transition-colors hover:text-gold-200">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/how-to-vote" className="text-ivory/70 transition-colors hover:text-gold-200">
                Voting Rules
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">Contact</h3>
          <ul className="mt-5 space-y-3 text-sm text-ivory/70">
            {settings?.contact_email && (
              <li>
                <a href={`mailto:${settings.contact_email}`} className="inline-flex items-center gap-2 hover:text-gold-200">
                  <Mail className="size-4 text-gold-500" aria-hidden /> {settings.contact_email}
                </a>
              </li>
            )}
            {settings?.contact_phone && (
              <li>
                <a href={`tel:${settings.contact_phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2 hover:text-gold-200">
                  <Phone className="size-4 text-gold-500" aria-hidden /> {settings.contact_phone}
                </a>
              </li>
            )}
            {wa && (
              <li>
                <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-gold-200">
                  <ChatIcon className="size-4 text-gold-500" aria-hidden /> Chat on WhatsApp
                </a>
              </li>
            )}
            {!settings?.contact_email && !settings?.contact_phone && !wa && (
              <li className="text-smoke">Contact details will be published by the organisers.</li>
            )}
          </ul>
        </div>
      </Container>
      <div className="border-t border-white/5">
        <Container className="flex flex-col items-center justify-between gap-3 py-6 text-xs text-smoke sm:flex-row">
          <p>© 2026 {SITE.org}. All rights reserved.</p>
          <p className="uppercase tracking-[0.25em]">Kogi Creative Frame Award · 2026</p>
        </Container>
      </div>
    </footer>
  )
}

// ------------------------------------------------------- WhatsApp FAB
export async function WhatsAppButton() {
  const settings = await loadSettings()
  const href = whatsappLink(settings?.whatsapp_number, 'Hello APF, I need help with KCFA 2026 voting.')
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with the organisers on WhatsApp"
      className="group fixed bottom-5 right-5 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-[#1fae5b] pl-4 pr-5 text-sm font-semibold text-white shadow-[0_18px_40px_-12px_rgb(31_174_91/0.7)] transition-transform hover:-translate-y-0.5 sm:bottom-7 sm:right-7"
    >
      <ChatIcon className="size-6" aria-hidden />
      <span className="hidden sm:inline">Need help?</span>
    </a>
  )
}

// --------------------------------------------- Voting status ribbon
export async function VotingStatusRibbon() {
  const settings = await loadSettings()
  if (!settings) return null
  const phase = getVotingPhase(settings)
  let text: string | null = settings.announcement
  let tone: 'gold' | 'red' = 'gold'
  let link: { href: string; label: string } | null = null

  if (phase === 'results') {
    text = 'Official KCFA 2026 results have been published.'
    link = { href: '/leaderboard', label: 'See the winners' }
  } else if (phase === 'closed') {
    text = 'Voting has closed. Thank you for supporting the nominees — results will be announced soon.'
    tone = 'red'
  } else if (phase === 'not_started' && settings.voting_starts_at) {
    text = `Voting opens ${formatDateTime(settings.voting_starts_at)} (WAT).`
  } else if (!text && settings.voting_closes_at) {
    text = `Voting closes ${formatDateTime(settings.voting_closes_at)} (WAT). Get your votes in!`
    link = { href: '/nominees', label: 'Vote now' }
  }
  if (!text) return null

  return (
    <div
      className={
        tone === 'red'
          ? 'bg-ember-600 text-white'
          : 'bg-gradient-to-r from-gold-700 via-gold-500 to-gold-700 text-ink-950'
      }
    >
      <p className="mx-auto max-w-7xl px-5 py-2 text-center text-xs font-semibold sm:text-sm">
        {text}{' '}
        {link && (
          <Link href={link.href} className="underline decoration-2 underline-offset-2">
            {link.label} →
          </Link>
        )}
      </p>
    </div>
  )
}

// ----------------------------------------- Backend not configured
export function BackendNotice() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-gold-500/30 bg-gold-500/[0.06] p-8 text-center">
      <p className="font-display text-2xl uppercase tracking-wide text-gold-200">Voting platform not connected yet</p>
      <p className="mt-3 text-sm leading-relaxed text-mist">
        The database has not been configured for this deployment, so nominees and live votes cannot be shown. The
        organisers need to add the Supabase environment variables described in the project README.
      </p>
    </div>
  )
}

// ------------------------------------- Dev-only design preview banner
export function PreviewBanner() {
  const mode = previewDataMode()
  if (mode === 'off') return null
  return (
    <div role="status" className="border-b border-ember-500/40 bg-ember-700 text-white">
      <p className="mx-auto max-w-7xl px-5 py-2 text-center text-xs font-semibold sm:text-sm">
        DESIGN PREVIEW (local development only) — not connected to the database.{' '}
        {mode === 'sample-votes'
          ? 'Vote numbers are SAMPLE values for layout testing, not real votes.'
          : 'All nominees show 0 votes.'}{' '}
        Nothing can be submitted.
      </p>
    </div>
  )
}
