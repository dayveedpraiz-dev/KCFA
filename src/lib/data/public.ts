import 'server-only'
import { cache } from 'react'
import { connection } from 'next/server'
import { previewDataMode } from '@/lib/env'
import { previewContestants, previewPaymentAccount, previewSettings } from '@/lib/preview/fixtures'
import { createPublicClient } from '@/lib/supabase/server'
import type { Category, CompetitionSettings, Contestant, PublicPaymentAccount } from '@/lib/types'

/**
 * Public data access. Everything here runs at request time (live vote
 * counts) under the anonymous role, so row level security decides what a
 * visitor may see. React.cache de-duplicates calls within one request.
 */

export const CONTESTANT_PUBLIC_COLUMNS =
  'id, slug, name, real_name, category_id, short_description, bio, photo_url, poster_url, social_url, is_active, is_featured, sort_order, total_votes, category:categories(id, name, slug)'

class DataError extends Error {
  constructor(what: string, cause: { message: string }) {
    super(`Could not load ${what}: ${cause.message}`)
    this.name = 'DataError'
  }
}

function normalizeContestant(row: Record<string, unknown>): Contestant {
  const category = Array.isArray(row.category) ? row.category[0] : row.category
  return {
    ...(row as unknown as Contestant),
    total_votes: Number(row.total_votes ?? 0),
    category: (category as Contestant['category']) ?? null,
  }
}

export const getSettings = cache(async (): Promise<CompetitionSettings> => {
  await connection()
  if (previewDataMode() !== 'off') return previewSettings()
  const { data, error } = await createPublicClient()
    .from('competition_settings')
    .select('*')
    .eq('id', 1)
    .single()
  if (error) throw new DataError('competition settings', error)
  return data as CompetitionSettings
})

export const getCategories = cache(async (): Promise<Category[]> => {
  await connection()
  if (previewDataMode() !== 'off') return []
  const { data, error } = await createPublicClient()
    .from('categories')
    .select('id, name, slug, description, sort_order, is_active')
    .order('sort_order')
    .order('name')
  if (error) throw new DataError('categories', error)
  return (data ?? []) as Category[]
})

export const getContestants = cache(async (): Promise<Contestant[]> => {
  await connection()
  const preview = previewDataMode()
  if (preview !== 'off') return previewContestants(preview === 'sample-votes')
  const { data, error } = await createPublicClient()
    .from('contestants')
    .select(CONTESTANT_PUBLIC_COLUMNS)
    .eq('is_active', true)
    .order('sort_order')
    .order('name')
  if (error) throw new DataError('nominees', error)
  return (data ?? []).map((r) => normalizeContestant(r as Record<string, unknown>))
})

export const getContestantBySlug = cache(async (slug: string): Promise<Contestant | null> => {
  await connection()
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null
  const preview = previewDataMode()
  if (preview !== 'off') return previewContestants(preview === 'sample-votes').find((c) => c.slug === slug) ?? null
  const { data, error } = await createPublicClient()
    .from('contestants')
    .select(CONTESTANT_PUBLIC_COLUMNS)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  if (error) throw new DataError('nominee', error)
  return data ? normalizeContestant(data as Record<string, unknown>) : null
})

/** The bank account a visitor must pay for this contestant (null = unavailable). */
export const getPaymentAccountFor = cache(async (contestantId: string): Promise<PublicPaymentAccount | null> => {
  await connection()
  if (previewDataMode() !== 'off') return previewPaymentAccount(contestantId)
  const { data, error } = await createPublicClient().rpc('get_contestant_payment_account', {
    p_contestant_id: contestantId,
  })
  if (error) throw new DataError('payment details', error)
  const row = Array.isArray(data) ? data[0] : data
  return (row as PublicPaymentAccount | undefined) ?? null
})
