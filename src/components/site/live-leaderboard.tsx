'use client'

import { Crown, Medal, Trophy } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { NomineePhoto } from '@/components/site/nominee-card'
import { useLiveContestants } from '@/components/site/use-live-contestants'
import { AnimatedNumber } from '@/components/ui/client'
import { LiveDot } from '@/components/ui/primitives'
import { cn } from '@/lib/cn'
import { rankContestants } from '@/lib/format'
import { PLACEHOLDER } from '@/lib/site'
import type { Category, Contestant, RankedContestant } from '@/lib/types'

const PODIUM_STYLE = {
  1: { ring: 'ring-gold-400', label: 'text-gold-300', chip: 'bg-gradient-to-b from-gold-200 via-gold-400 to-gold-600 text-ink-950', height: 'sm:pt-0', Icon: Crown },
  2: { ring: 'ring-zinc-300/70', label: 'text-zinc-200', chip: 'bg-gradient-to-b from-zinc-100 to-zinc-400 text-ink-950', height: 'sm:pt-14', Icon: Medal },
  3: { ring: 'ring-amber-700/80', label: 'text-amber-500', chip: 'bg-gradient-to-b from-amber-500 to-amber-800 text-ivory', height: 'sm:pt-24', Icon: Medal },
} as const

function Podium({ top, leaderVotes, final }: { top: RankedContestant[]; leaderVotes: number; final: boolean }) {
  // Visual order on wide screens: 2nd, 1st, 3rd
  const order = [top[1], top[0], top[2]].filter(Boolean) as RankedContestant[]
  const cols =
    order.length === 1 ? 'mx-auto max-w-sm' : order.length === 2 ? 'mx-auto max-w-3xl sm:grid-cols-2' : 'sm:grid-cols-3'
  return (
    <div className={cn('grid items-end gap-5', cols)}>
      {order.map((c) => {
        const place = (Math.min(c.rank, 3) as 1 | 2 | 3)
        const s = PODIUM_STYLE[place]
        const isFirst = c.id === top[0]?.id
        const joint = top.filter((x) => x.rank === c.rank).length > 1 ? 'Joint ' : ''
        return (
          <Link
            key={c.id}
            href={`/nominees/${c.slug}`}
            className={cn('group relative block', s.height, isFirst ? 'order-first sm:order-none' : '')}
          >
            <div
              className={cn(
                'relative overflow-hidden rounded-3xl border border-white/[0.08] bg-ink-850 p-5 text-center transition-transform duration-500 group-hover:-translate-y-1',
                isFirst && 'border-gold-500/40 shadow-[0_40px_80px_-30px_rgb(212_175_55/0.45)]',
              )}
            >
              {isFirst && <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 w-48 rounded-full bg-gold-500/25 blur-3xl" aria-hidden />}
              <div className={cn('relative mx-auto overflow-hidden rounded-full ring-4', s.ring, isFirst ? 'size-36' : 'size-28')}>
                <NomineePhoto contestant={c} sizes="160px" />
              </div>
              <div className={cn('absolute right-5 top-5 inline-flex size-11 items-center justify-center rounded-full font-display text-xl', s.chip)}>
                {c.rank}
              </div>
              <p className={cn('mt-5 inline-flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-[0.3em]', s.label)}>
                <s.Icon className="size-3.5" aria-hidden />
                {joint}
                {final
                  ? place === 1
                    ? 'Winner'
                    : place === 2
                      ? 'First runner-up'
                      : 'Second runner-up'
                  : place === 1
                    ? 'Leading'
                    : `${place === 2 ? '2nd' : '3rd'} place`}
              </p>
              <h3 className="mt-2 font-display text-2xl uppercase leading-none tracking-wide text-ivory sm:text-[1.7rem]">{c.name}</h3>
              {c.category && <p className="mt-1.5 text-xs text-mist">{c.category.name}</p>}
              <p className="mt-4 font-display text-4xl text-gold-metal">
                <AnimatedNumber value={c.total_votes} />
              </p>
              <p className="text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-smoke">votes</p>
              {!isFirst && leaderVotes > 0 && (
                <p className="mt-2 text-xs text-smoke">{(leaderVotes - c.total_votes).toLocaleString('en-NG')} behind the leader</p>
              )}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

function Row({ c, leaderVotes, total }: { c: RankedContestant; leaderVotes: number; total: number }) {
  const pct = leaderVotes > 0 && c.total_votes > 0 ? Math.max(2, (c.total_votes / leaderVotes) * 100) : 0
  const share = total > 0 ? ((c.total_votes / total) * 100).toFixed(1) : null
  return (
    <li>
      <Link
        href={`/nominees/${c.slug}`}
        className="group flex items-center gap-4 rounded-2xl border border-white/[0.06] bg-ink-850/70 p-3 pr-5 transition-colors hover:border-gold-500/30 hover:bg-ink-800 sm:gap-5"
      >
        <span className="w-10 text-center font-display text-2xl text-gold-400/90 tabular-nums" aria-label={c.total_votes > 0 ? `Rank ${c.rank}` : 'Not ranked yet'}>
          {c.total_votes > 0 ? c.rank : '–'}
        </span>
        <span className="relative size-14 shrink-0 overflow-hidden rounded-xl">
          <NomineePhoto contestant={c} sizes="56px" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ivory group-hover:text-gold-100">
            {c.name}
            {c.real_name && <span className="font-normal text-mist"> · {c.real_name}</span>}
          </span>
          <span className="block truncate text-xs text-smoke">{c.category?.name ?? PLACEHOLDER.category}</span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-gold-700 via-gold-500 to-gold-300 transition-[width] duration-1000 ease-out-expo"
              style={{ width: `${pct}%` }}
            />
          </span>
        </span>
        <span className="text-right">
          <span className="block font-display text-xl text-ivory sm:text-2xl">
            <AnimatedNumber value={c.total_votes} />
          </span>
          <span className="block text-[0.65rem] text-smoke">{share === null ? 'votes' : `${share}% of votes`}</span>
        </span>
      </Link>
    </li>
  )
}

export function LiveLeaderboard({
  initial,
  categories = [],
  resultsPublished = false,
  variant = 'full',
  limit,
}: {
  initial: Contestant[]
  categories?: Category[]
  resultsPublished?: boolean
  variant?: 'full' | 'preview'
  limit?: number
}) {
  const { contestants, status } = useLiveContestants(initial)
  const [category, setCategory] = useState('all')

  const filtered = useMemo(
    () => (category === 'all' ? contestants : contestants.filter((c) => c.category?.id === category)),
    [contestants, category],
  )
  const ranked = useMemo(() => rankContestants(filtered), [filtered])
  const total = ranked.reduce((s, c) => s + c.total_votes, 0)
  const leaderVotes = ranked[0]?.total_votes ?? 0
  const usedCategories = categories.filter((cat) => contestants.some((c) => c.category?.id === cat.id))

  if (contestants.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
        <Trophy className="mx-auto size-10 text-gold-500/60" aria-hidden />
        <p className="mt-4 font-display text-2xl uppercase">Leaderboard coming soon</p>
        <p className="mt-2 text-sm text-mist">Nominees will appear here once they are announced.</p>
      </div>
    )
  }

  if (variant === 'preview') {
    const rows = ranked.slice(0, limit ?? 5)
    return (
      <div>
        <div className="mb-4 flex items-center justify-between">
          <LiveDot label={status === 'live' ? 'Live' : 'Auto-updating'} />
          <span className="text-xs text-smoke">{total.toLocaleString('en-NG')} approved votes</span>
        </div>
        <ol className="space-y-3">
          {rows.map((c) => (
            <Row key={c.id} c={c} leaderVotes={leaderVotes} total={total} />
          ))}
        </ol>
      </div>
    )
  }

  const hasVotes = total > 0
  // Only nominees with approved votes can stand on the podium.
  const podium = ranked.filter((c) => c.total_votes > 0).slice(0, 3)
  const podiumIds = new Set(podium.map((c) => c.id))
  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1">
          {[{ id: 'all', name: 'Overall' }, ...usedCategories].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              aria-pressed={category === cat.id}
              className={cn(
                'h-10 shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors',
                category === cat.id
                  ? 'border-gold-400 bg-gold-500 text-ink-950'
                  : 'border-white/10 text-ivory/70 hover:border-gold-500/40 hover:text-ivory',
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-smoke">{total.toLocaleString('en-NG')} approved votes</span>
          {!resultsPublished && <LiveDot label={status === 'live' ? 'Live' : 'Auto-updating'} />}
        </div>
      </div>

      {!hasVotes && (
        <p className="mt-6 rounded-xl border border-gold-500/20 bg-gold-500/[0.05] px-4 py-3 text-sm text-gold-100">
          No approved votes yet{category !== 'all' ? ' in this category' : ''}. Rankings appear as soon as the first payments are verified.
        </p>
      )}

      {podium.length > 0 && (
        <div className="mt-10">
          <Podium top={podium} leaderVotes={leaderVotes} final={resultsPublished} />
        </div>
      )}

      <ol className="mt-10 space-y-3">
        {ranked.filter((c) => !podiumIds.has(c.id)).map((c) => (
          <Row key={c.id} c={c} leaderVotes={leaderVotes} total={total} />
        ))}
      </ol>
    </div>
  )
}
