import { Suspense } from 'react'
import { PreviewBanner, SiteFooter, SiteFooterLoader, VotingStatusRibbon, WhatsAppButton } from '@/components/site/site-chrome'
import { SiteHeader, SiteHeaderWithPath } from '@/components/site/site-header'

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-[60] rounded-full bg-gold-500 px-4 py-2 font-semibold text-ink-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <PreviewBanner />
      <Suspense fallback={null}>
        <VotingStatusRibbon />
      </Suspense>
      <Suspense fallback={<SiteHeader pathname={null} />}>
        <SiteHeaderWithPath />
      </Suspense>
      <main id="main" className="flex-1">
        {children}
      </main>
      <Suspense fallback={<SiteFooter settings={null} />}>
        <SiteFooterLoader />
      </Suspense>
      <Suspense fallback={null}>
        <WhatsAppButton />
      </Suspense>
    </div>
  )
}
