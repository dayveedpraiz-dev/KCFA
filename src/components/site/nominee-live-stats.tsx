'use client'

import { useMemo } from 'react'
import { useLiveContestants } from '@/components/site/use-live-contestants'
import { AnimatedNumber } from '@/components/ui/client'
import { LiveDot } from '@/components/ui/primitives'
import { rankContestants } from '@/lib/format'
import type { Contestant } from '@/lib/types'

/** Live approved-vote count, rank and share for one nominee. */
export function NomineeLiveStats({ initial, contestantId }: { initial: Contestant[]; contestantId: string }) {
  const { contestants } = useLiveContestants(initial)
  const { me, rank, share, total } = useMemo(() => {
    const ranked = rankContestants(contestants)
    const total = ranked.reduce((s, c) => s + c.total_votes, 0)
    const me = ranked.find((c) => c.id === contestantId)
    return {
      me,
      rank: me?.rank ?? null,
      share: me && total > 0 ? Math.round((me.total_votes / total) * 1000) / 10 : 0,
      total: ranked.length,
    }
  }, [contestants, contestantId])

  const votes = me?.total_votes ?? 0
  return (
    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-gold-500/20 bg-gold-500/15">
      <div className="bg-ink-900 px-4 py-5">
        <LiveDot label="Votes" />
        <p className="mt-2 font-display text-4xl leading-none text-gold-metal sm:text-5xl">
          <AnimatedNumber value={votes} />
        </p>
      </div>
      <div className="bg-ink-900 px-4 py-5">
        <p className="text-[0.7rem] font-bold uppercase tracking-[0.25em] text-smoke">Rank</p>
        <p className="mt-2 font-display text-4xl leading-none text-ivory sm:text-5xl">
          {votes > 0 && rank ? `#${rank}` : '—'}
          <span className="ml-1 text-base text-smoke">/{total}</span>
        </p>
      </div>
      <div className="bg-ink-900 px-4 py-5">
        <p className="text-[0.7rem] font-bold uppercase tracking-[0.25em] text-smoke">Share</p>
        <p className="mt-2 font-display text-4xl leading-none text-ivory sm:text-5xl">{total > 0 ? `${share}%` : '—'}</p>
      </div>
    </div>
  )
}
