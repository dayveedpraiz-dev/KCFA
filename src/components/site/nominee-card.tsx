import { ArrowUpRight, Crown } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { buttonClass } from '@/components/ui/button'
import { PosterTag } from '@/components/ui/primitives'
import { cn } from '@/lib/cn'
import { formatNumber, initials } from '@/lib/format'
import { PLACEHOLDER } from '@/lib/site'
import type { Contestant } from '@/lib/types'

export function NomineePhoto({
  contestant,
  sizes,
  priority,
  className,
}: {
  contestant: Pick<Contestant, 'name' | 'photo_url'>
  sizes: string
  priority?: boolean
  className?: string
}) {
  if (!contestant.photo_url) {
    return (
      <div
        className={cn(
          'flex size-full items-center justify-center bg-gradient-to-br from-gold-700 via-gold-900 to-ink-900',
          className,
        )}
        aria-label={contestant.name}
        role="img"
      >
        <span className="font-display text-5xl text-gold-200/90">{initials(contestant.name)}</span>
      </div>
    )
  }
  return (
    <Image
      src={contestant.photo_url}
      alt={`${contestant.name} — KCFA 2026 nominee`}
      fill
      sizes={sizes}
      loading={priority ? 'eager' : undefined}
      fetchPriority={priority ? 'high' : undefined}
      className={cn('object-cover', className)}
    />
  )
}

export function NomineeCard({
  contestant,
  rank,
  votingOpen = true,
  priority,
  index = 0,
  votesNode,
}: {
  contestant: Contestant
  rank?: number
  votingOpen?: boolean
  priority?: boolean
  index?: number
  /** Optional custom vote display (e.g. animated live counter). */
  votesNode?: React.ReactNode
}) {
  const leader = rank === 1 && contestant.total_votes > 0
  return (
    <article
      data-reveal
      style={{ ['--reveal-delay' as string]: `${(index % 4) * 80}ms` }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-850 edge-gold transition-all duration-500 ease-out-expo hover:-translate-y-1.5 hover:border-gold-500/30 hover:shadow-[0_30px_60px_-25px_rgb(212_175_55/0.35)]"
    >
      <Link href={`/nominees/${contestant.slug}`} className="relative block aspect-[4/5] overflow-hidden" tabIndex={-1} aria-hidden>
        <NomineePhoto
          contestant={contestant}
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, (min-width: 520px) 45vw, 92vw"
          priority={priority}
          className="transition-transform duration-[1.2s] ease-out-expo group-hover:scale-[1.06]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-transparent" />
        <div className="viewfinder pointer-events-none absolute inset-3 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        <div className="absolute left-3 top-3 flex items-center gap-2">
          <PosterTag>Nominee</PosterTag>
        </div>
        {rank !== undefined && contestant.total_votes > 0 && (
          <div
            className={cn(
              'absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-display text-sm tracking-wide',
              leader ? 'bg-gold-400 text-ink-950' : 'bg-ink-950/80 text-gold-200 ring-1 ring-gold-500/40 backdrop-blur',
            )}
          >
            {leader && <Crown className="size-3.5" aria-hidden />}#{rank}
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 p-5">
          <p
            className={cn(
              'text-[0.65rem] font-semibold uppercase tracking-[0.25em]',
              contestant.category ? 'text-gold-300' : 'text-ivory/60',
            )}
          >
            {contestant.category?.name ?? PLACEHOLDER.category}
          </p>
          <h3 className="mt-1.5 font-display text-[1.7rem] uppercase leading-none tracking-wide text-ivory">{contestant.name}</h3>
          {contestant.real_name && <p className="mt-1 truncate text-sm text-ivory/75">{contestant.real_name}</p>}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-4 p-5 pt-4">
        {contestant.short_description && (
          <p className="line-clamp-2 text-sm leading-relaxed text-mist">{contestant.short_description}</p>
        )}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/[0.06] pt-4">
          <div>
            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.25em] text-smoke">Approved votes</p>
            <p className="font-display text-2xl leading-tight text-gold-metal">
              {votesNode ?? formatNumber(contestant.total_votes)}
            </p>
          </div>
          <Link
            href={`/nominees/${contestant.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ivory/60 transition-colors hover:text-gold-200"
          >
            Profile <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        {votingOpen ? (
          <Link href={`/vote/${contestant.slug}`} className={buttonClass('vote', 'md', 'w-full')}>
            Vote for {contestant.name.length > 18 ? 'this nominee' : contestant.name}
          </Link>
        ) : (
          <Link href={`/nominees/${contestant.slug}`} className={buttonClass('subtle', 'md', 'w-full')}>
            View profile
          </Link>
        )}
      </div>
    </article>
  )
}
