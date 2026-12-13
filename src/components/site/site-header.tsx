'use client'

import { Menu, Search, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Logo } from '@/components/brand/logo'
import { buttonClass } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { NAV_LINKS } from '@/lib/site'

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export function SiteHeaderWithPath() {
  const pathname = usePathname()
  return <SiteHeader pathname={pathname} />
}

export function SiteHeader({ pathname }: { pathname: string | null }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [menuTop, setMenuTop] = useState(64)
  const headerRef = useRef<HTMLElement>(null)

  function toggleMenu() {
    // The menu sits directly under the header, wherever the header is
    // (announcement ribbons can push it down before the page scrolls).
    const bottom = headerRef.current?.getBoundingClientRect().bottom
    if (bottom) setMenuTop(Math.max(0, Math.round(bottom)))
    setOpen((v) => !v)
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <header
        ref={headerRef}
        className={cn(
          'sticky top-0 z-50 transition-all duration-500',
          scrolled || open
            ? 'border-b border-gold-500/10 bg-ink-950/85 backdrop-blur-xl'
            : 'border-b border-transparent bg-gradient-to-b from-ink-950/80 to-transparent',
        )}
      >
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:h-[4.5rem] sm:px-8">
          <Logo />

          <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex xl:gap-1">
            {/* The logo is the home link on desktop; "Home" stays in the mobile menu. */}
            {NAV_LINKS.filter((l) => l.href !== '/').map((l) => {
              const active = isActive(pathname, l.href)
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-medium transition-colors xl:px-4',
                    active ? 'text-gold-200' : 'text-ivory/70 hover:text-ivory',
                  )}
                >
                  {l.label}
                  <span
                    className={cn(
                      'absolute inset-x-2.5 -bottom-0.5 h-px xl:inset-x-4 origin-left bg-gold-400 transition-transform duration-500',
                      active ? 'scale-x-100' : 'scale-x-0',
                    )}
                    aria-hidden
                  />
                </Link>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/track"
              className="hidden items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm text-ivory/70 transition-colors hover:text-ivory md:inline-flex"
              title="Track my vote"
            >
              <Search className="size-4" aria-hidden /> <span className="lg:max-xl:sr-only">Track vote</span>
            </Link>
            <Link href="/nominees" className={buttonClass('vote', 'sm', 'hidden sm:inline-flex')}>
              Vote Now
            </Link>
            <button
              type="button"
              onClick={toggleMenu}
              className="inline-flex size-10 items-center justify-center rounded-full border border-white/10 text-ivory lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu: a sibling of <header>, because the header's backdrop
          filter would otherwise become the containing block of this fixed
          element and collapse it to zero height. */}
      <div
        id="mobile-menu"
        style={{ top: menuTop }}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 overflow-y-auto bg-ink-950/98 backdrop-blur-xl transition-all duration-500 lg:hidden',
          open ? 'visible opacity-100' : 'invisible opacity-0',
        )}
      >
        <nav aria-label="Mobile" className="flex flex-col px-6 pb-10 pt-6">
          {[...NAV_LINKS, { href: '/track', label: 'Track My Vote' }].map((l, i) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              style={{ transitionDelay: open ? `${i * 40}ms` : '0ms' }}
              className={cn(
                'flex items-center justify-between border-b border-white/5 py-5 font-display text-3xl uppercase tracking-wide transition-all duration-500',
                open ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
                isActive(pathname, l.href) ? 'text-gold-300' : 'text-ivory',
              )}
            >
              {l.label}
              <span className="text-sm text-gold-500/70">0{i + 1}</span>
            </Link>
          ))}
          <Link href="/nominees" onClick={() => setOpen(false)} className={buttonClass('vote', 'lg', 'mt-8 w-full')}>
            Vote Now · ₦100 per vote
          </Link>
          <p className="mt-8 text-center text-xs uppercase tracking-[0.3em] text-smoke">Artistry, Pixels &amp; Frames</p>
        </nav>
      </div>
    </>
  )
}
