'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'

export type DeckPoster = { slug: string; name: string; src: string }

const INTERVAL_MS = 4200

/**
 * A fanned stack of the official KCFA 2026 nominee posters that cycles
 * through every nominee in turn (alphabetical, so no one is favoured).
 * Pauses on hover/focus and never auto-advances for visitors who prefer
 * reduced motion.
 */
export function PosterDeck({ posters, priority = false }: { posters: DeckPoster[]; priority?: boolean }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const reduced = useRef(false)
  const n = posters.length

  useEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }, [])

  useEffect(() => {
    if (n < 2 || paused) return
    const id = window.setInterval(() => {
      if (!reduced.current && document.visibilityState === 'visible') setActive((a) => (a + 1) % n)
    }, INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [n, paused])

  if (n === 0) return null
  const current = posters[active]!

  return (
    <div
      className="relative isolate"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="absolute inset-[8%] rounded-full bg-gold-500/25 blur-[90px]" aria-hidden />
      <div className="relative mx-auto aspect-[900/1150] w-[78%] max-w-[23rem]">
        {posters.map((p, i) => {
          const offset = (i - active + n) % n // 0 = front
          const visible = offset < 3
          const transforms = [
            'translate3d(0,0,0) rotate(0deg) scale(1)',
            'translate3d(16%,2%,0) rotate(7deg) scale(0.9)',
            'translate3d(-16%,3%,0) rotate(-7deg) scale(0.84)',
          ]
          return (
            <div
              key={p.slug}
              aria-hidden={offset !== 0}
              className={cn(
                'absolute inset-0 overflow-hidden rounded-[1.1rem] border bg-ink-950 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)] transition-[transform,opacity] duration-[900ms] ease-out-expo',
                offset === 0 ? 'border-gold-400/60' : 'border-white/10',
              )}
              style={{
                transform: visible ? transforms[offset] : transforms[2],
                opacity: offset === 0 ? 1 : offset === 1 ? 0.55 : offset === 2 ? 0.35 : 0,
                zIndex: 30 - offset,
              }}
            >
              <Image
                src={p.src}
                alt={offset === 0 ? `Official KCFA 2026 nominee poster for ${p.name}` : ''}
                fill
                sizes="(min-width: 1024px) 26rem, 70vw"
                loading={priority && i === 0 ? 'eager' : undefined}
                fetchPriority={priority && i === 0 ? 'high' : undefined}
                className="object-cover"
              />
              {offset === 0 && (
                <Link
                  href={`/nominees/${p.slug}`}
                  className="absolute inset-0"
                  aria-label={`${p.name}: official KCFA 2026 nominee poster. View profile`}
                />
              )}
            </div>
          )
        })}
      </div>

      <div className="relative mt-6 flex flex-col items-center gap-3">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.25em] text-mist" aria-live="polite">
          Official poster · <span className="text-gold-200">{current.name}</span>
        </p>
        <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Choose a nominee poster">
          {posters.map((p, i) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show ${p.name}'s poster`}
              aria-pressed={i === active}
              className="group flex size-6 items-center justify-center"
            >
              <span
                className={cn(
                  'block h-1.5 rounded-full transition-all duration-500',
                  i === active ? 'w-5 bg-gold-400' : 'w-1.5 bg-white/25 group-hover:bg-white/50',
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
