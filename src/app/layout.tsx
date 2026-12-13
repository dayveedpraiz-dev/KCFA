import type { Metadata, Viewport } from 'next'
import { Anton, Cormorant_Garamond, Manrope } from 'next/font/google'
import { Suspense } from 'react'
import { Toaster } from 'sonner'
import { RevealRoot } from '@/components/ui/client'
import { getSiteUrl } from '@/lib/env'
import { SITE } from '@/lib/site'
import './globals.css'

const anton = Anton({ subsets: ['latin'], weight: '400', variable: '--font-anton', display: 'swap' })
const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['italic', 'normal'],
  variable: '--font-cormorant',
  display: 'swap',
})
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${SITE.competitionShort} Voting · Kogi Creative Frame Award | APF`,
    template: `%s · ${SITE.competitionShort} | APF`,
  },
  description: SITE.description,
  applicationName: 'KCFA 2026 Voting',
  keywords: ['KCFA 2026', 'Kogi Creative Frame Award', 'APF Community', 'Artistry Pixels & Frames', 'vote', 'Kogi'],
  openGraph: {
    type: 'website',
    siteName: 'KCFA 2026 · APF Community',
    title: `${SITE.competition} — Vote Now`,
    description: SITE.description,
    locale: 'en_NG',
  },
  twitter: { card: 'summary_large_image', title: `${SITE.competition} — Vote Now`, description: SITE.description },
}

export const viewport: Viewport = {
  themeColor: '#050505',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-NG" className={`${anton.variable} ${cormorant.variable} ${manrope.variable}`}>
      <body className="min-h-dvh overflow-x-hidden">
        {children}
        <Toaster
          theme="dark"
          position="top-center"
          richColors
          toastOptions={{
            style: { background: '#111111', border: '1px solid rgb(212 175 55 / 0.25)', color: '#ffffff' },
          }}
        />
        <Suspense fallback={null}>
          <RevealRoot />
        </Suspense>
      </body>
    </html>
  )
}
