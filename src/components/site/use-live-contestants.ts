'use client'

import { useEffect, useRef, useState } from 'react'
import { getBrowserClient } from '@/lib/supabase/browser'
import type { Contestant } from '@/lib/types'

const COLUMNS =
  'id, slug, name, real_name, category_id, short_description, bio, photo_url, poster_url, social_url, is_active, is_featured, sort_order, total_votes, category:categories(id, name, slug)'

export type LiveStatus = 'connecting' | 'live' | 'polling'

function normalize(rows: Record<string, unknown>[]): Contestant[] {
  return rows.map((row) => {
    const category = Array.isArray(row.category) ? row.category[0] : row.category
    return {
      ...(row as unknown as Contestant),
      total_votes: Number(row.total_votes ?? 0),
      category: (category as Contestant['category']) ?? null,
    }
  })
}

/**
 * Keeps a contestant list in sync with the database without page reloads.
 * Primary channel: Supabase Realtime (postgres_changes on `contestants`,
 * fired when an admin approves a payment). Fallback: polling every 30s
 * while the tab is visible, if the realtime channel isn't available.
 */
export function useLiveContestants(initial: Contestant[]) {
  const [contestants, setContestants] = useState(initial)
  const [status, setStatus] = useState<LiveStatus>('connecting')
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const supabase = getBrowserClient()
    if (!supabase) return

    let cancelled = false
    const refetch = async () => {
      const { data, error } = await supabase
        .from('contestants')
        .select(COLUMNS)
        .eq('is_active', true)
        .order('sort_order')
        .order('name')
      if (!cancelled && !error && data) {
        setContestants(normalize(data as Record<string, unknown>[]))
        setUpdatedAt(Date.now())
      }
    }
    const scheduleRefetch = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(refetch, 500)
    }

    const channel = supabase
      .channel('public:contestants')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contestants' }, scheduleRefetch)
      .subscribe((state) => {
        if (cancelled) return
        if (state === 'SUBSCRIBED') {
          setStatus('live')
          scheduleRefetch()
        } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT' || state === 'CLOSED') {
          setStatus('polling')
        }
      })

    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible' && channel.state !== 'joined') refetch()
    }, 30_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') scheduleRefetch()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      window.clearTimeout(timer.current)
      window.clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [])

  return { contestants, status, updatedAt }
}
