import { AlertTriangle, Mail, Phone, Search } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ChatIcon, FacebookIcon, InstagramIcon, TiktokIcon, XIcon, YoutubeIcon } from '@/components/site/icons'
import { PageHeader } from '@/components/site/page-header'
import { Alert, Container, Skeleton } from '@/components/ui/primitives'
import { getSettings } from '@/lib/data/public'
import { hasPublicData } from '@/lib/env'
import { whatsappLink } from '@/lib/format'
import { PLACEHOLDER, SITE } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Contact',
  description: `Contact the organisers of ${SITE.competitionShort}.`,
}

async function ContactChannels() {
  const settings = await getSettings()
  const wa = whatsappLink(settings.whatsapp_number, 'Hello APF, I have a question about KCFA 2026 voting.')
  const channels = [
    wa && { href: wa, label: 'WhatsApp', value: 'Chat with the organisers', Icon: ChatIcon, external: true },
    settings.contact_email && {
      href: `mailto:${settings.contact_email}`,
      label: 'E-mail',
      value: settings.contact_email,
      Icon: Mail,
      external: false,
    },
    settings.contact_phone && {
      href: `tel:${settings.contact_phone.replace(/\s/g, '')}`,
      label: 'Phone',
      value: settings.contact_phone,
      Icon: Phone,
      external: false,
    },
  ].filter(Boolean) as { href: string; label: string; value: string; Icon: typeof Mail; external: boolean }[]

  const socials = [
    { href: settings.instagram_url, label: 'Instagram', Icon: InstagramIcon },
    { href: settings.facebook_url, label: 'Facebook', Icon: FacebookIcon },
    { href: settings.x_url, label: 'X (Twitter)', Icon: XIcon },
    { href: settings.tiktok_url, label: 'TikTok', Icon: TiktokIcon },
    { href: settings.youtube_url, label: 'YouTube', Icon: YoutubeIcon },
  ].filter((s) => Boolean(s.href)) as { href: string; label: string; Icon: typeof InstagramIcon }[]

  if (channels.length === 0 && socials.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-8 text-center text-mist">
        {PLACEHOLDER.contact}
      </p>
    )
  }

  return (
    <div className="space-y-8">
      {channels.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {channels.map(({ href, label, value, Icon, external }) => (
            <li key={label}>
              <a
                href={href}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-ink-850/70 p-5 transition-colors hover:border-gold-500/40"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-gold-500/30 bg-gold-500/10">
                  <Icon className="size-5 text-gold-300" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.7rem] font-semibold uppercase tracking-[0.25em] text-smoke">{label}</span>
                  <span className="block truncate font-semibold text-ivory">{value}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {socials.length > 0 && (
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.25em] text-smoke">Follow APF</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {socials.map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-ivory/80 transition-colors hover:border-gold-500/50 hover:text-gold-200"
              >
                <Icon className="size-4" aria-hidden /> {label}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Talk to the"
        accent="organisers"
        description="Questions about voting, a payment or a nominee? Reach the KCFA 2026 team here."
      />
      <section className="py-16 sm:py-20">
        <Container className="grid gap-12 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-3xl uppercase">Get in touch</h2>
            <div className="mt-6">
              {hasPublicData() ? (
                <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
                  <ContactChannels />
                </Suspense>
              ) : (
                <p className="rounded-2xl border border-dashed border-white/15 px-6 py-8 text-center text-mist">{PLACEHOLDER.contact}</p>
              )}
            </div>
          </div>
          <aside className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-white/[0.08] bg-ink-850/70 p-6">
              <h3 className="flex items-center gap-2 font-display text-xl uppercase tracking-wide">
                <Search className="size-5 text-gold-400" aria-hidden /> Asking about a payment?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">
                Include your <strong className="text-ivory">KCFA payment reference</strong> (for example KCFA-7Q2M9XKD) and the
                name on the paying account. You can also check the status yourself on{' '}
                <Link href="/track" className="font-semibold text-gold-300 underline-offset-4 hover:underline">
                  Track My Vote
                </Link>
                .
              </p>
            </div>
            <Alert tone="red" title="Beware of impostors">
              <span className="flex gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                The organisers will never ask you to pay into an account by phone, chat or DM. Only pay into the account shown
                on a nominee’s voting page on this website.
              </span>
            </Alert>
          </aside>
        </Container>
      </section>
    </>
  )
}
