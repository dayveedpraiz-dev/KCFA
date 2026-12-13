import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ChatIcon } from '@/components/site/icons'
import { PageHeader } from '@/components/site/page-header'
import { ButtonLink } from '@/components/ui/button'
import { Container } from '@/components/ui/primitives'
import { FAQS } from '@/lib/content'
import { getSettings } from '@/lib/data/public'
import { hasPublicData } from '@/lib/env'
import { whatsappLink } from '@/lib/format'

export const metadata: Metadata = {
  title: 'FAQ',
  description: 'Answers to common questions about voting in KCFA 2026.',
}

async function ContactCta() {
  if (!hasPublicData()) return null
  const settings = await getSettings().catch(() => null)
  const wa = whatsappLink(settings?.whatsapp_number, 'Hello, I have a question about KCFA 2026 voting.')
  if (!wa && !settings?.contact_email) return null
  return (
    <div className="mt-14 rounded-3xl border border-gold-500/25 bg-gold-500/[0.05] p-8 text-center">
      <p className="font-display text-3xl uppercase">Still need help?</p>
      <p className="mt-2 text-mist">Message the organisers with your payment reference and we’ll help.</p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        {wa && (
          <ButtonLink href={wa} target="_blank" rel="noopener noreferrer" variant="gold">
            <ChatIcon className="size-4" aria-hidden /> WhatsApp us
          </ButtonLink>
        )}
        {settings?.contact_email && (
          <ButtonLink href={`mailto:${settings.contact_email}`} variant="subtle">
            E-mail {settings.contact_email}
          </ButtonLink>
        )}
      </div>
    </div>
  )
}

export default function FaqPage() {
  return (
    <>
      <PageHeader eyebrow="Help centre" title="Frequently asked" accent="questions" />
      <section className="py-16">
        <Container className="max-w-4xl">
          <div className="space-y-3">
            {FAQS.map((f, i) => (
              <details
                key={f.q}
                open={i === 0}
                className="group rounded-2xl border border-white/[0.07] bg-ink-850/70 px-6 py-5 open:border-gold-500/30"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold text-ivory">
                  {f.q}
                  <span className="text-2xl text-gold-400 transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed text-mist">{f.a}</p>
              </details>
            ))}
          </div>
          <Suspense fallback={null}>
            <ContactCta />
          </Suspense>
        </Container>
      </section>
    </>
  )
}
