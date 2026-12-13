'use server'

import { randomUUID } from 'node:crypto'
import { authorizeAdmin } from '@/lib/auth'
import { afterMutation, formBool, formString, isUuid } from '@/lib/admin/mutations'
import { friendlyDbError } from '@/lib/errors'
import { readUpload } from '@/lib/files'
import { PHOTO_RULES } from '@/lib/site'
import { createSessionClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types'
import { contestantSchema, fieldErrors } from '@/lib/validation'

const BUCKET = 'contestant-photos'

/** Create or update a nominee (with optional photo upload). */
export async function saveContestant(
  _prev: ActionResult<{ id: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorizeAdmin()
  if (!auth.ok) return auth
  const isSuper = auth.admin.role === 'super_admin'

  const id = formString(formData, 'id')
  if (id && !isUuid(id)) return { ok: false, error: 'Invalid nominee.' }

  const parsed = contestantSchema.safeParse({
    name: formString(formData, 'name'),
    slug: formString(formData, 'slug'),
    realName: formString(formData, 'realName'),
    categoryId: formString(formData, 'categoryId'),
    shortDescription: formString(formData, 'shortDescription'),
    bio: formString(formData, 'bio'),
    socialUrl: formString(formData, 'socialUrl'),
    sortOrder: formString(formData, 'sortOrder') || '0',
    isActive: formBool(formData, 'isActive'),
    isFeatured: formBool(formData, 'isFeatured'),
    paymentAccountId: formString(formData, 'paymentAccountId'),
  })
  if (!parsed.success) {
    return { ok: false, error: 'Please correct the highlighted fields.', fieldErrors: fieldErrors(parsed.error) }
  }
  const v = parsed.data
  const supabase = await createSessionClient()

  // Optional new photo and poster, each verified by file signature.
  const uploaded: string[] = []
  async function upload(
    field: 'photo' | 'poster',
  ): Promise<{ ok: true; path: string | null; url: string | null } | { ok: false; error: string; field: string }> {
    const value = formData.get(field)
    if (!(value instanceof File) || value.size === 0) return { ok: true, path: null, url: null }
    const file = await readUpload(value, {
      maxBytes: PHOTO_RULES.maxBytes,
      allowed: ['image/jpeg', 'image/png', 'image/webp'],
      label: field,
    })
    if (!file.ok) return { ok: false, error: file.error, field }
    const path = `${field === 'poster' ? 'posters/' : ''}${v.slug}-${randomUUID().slice(0, 8)}.${file.type.ext}`
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file.bytes, {
      contentType: file.type.mime,
      cacheControl: '31536000',
      upsert: false,
    })
    if (upErr) return { ok: false, error: `${field === 'poster' ? 'Poster' : 'Photo'} upload failed: ${friendlyDbError(upErr)}`, field }
    uploaded.push(path)
    return { ok: true, path, url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl }
  }
  const photoUpload = await upload('photo')
  if (!photoUpload.ok) return { ok: false, error: photoUpload.error, fieldErrors: { photo: photoUpload.error } }
  const posterUpload = await upload('poster')
  if (!posterUpload.ok) {
    if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded)
    return { ok: false, error: posterUpload.error, fieldErrors: { poster: posterUpload.error } }
  }
  const uploadedPath = photoUpload.path
  const uploadedUrl = photoUpload.url
  const removePhoto = formBool(formData, 'removePhoto')
  const removePoster = formBool(formData, 'removePoster')

  const row: Record<string, unknown> = {
    name: v.name,
    slug: v.slug,
    real_name: v.realName,
    category_id: v.categoryId,
    short_description: v.shortDescription,
    bio: v.bio,
    social_url: v.socialUrl,
    sort_order: v.sortOrder,
    is_active: v.isActive,
    is_featured: v.isFeatured,
  }
  // Only super admins may decide which bank account a nominee uses
  // (the database trigger enforces the same rule).
  if (isSuper) row.payment_account_id = v.paymentAccountId
  if (uploadedUrl) {
    row.photo_url = uploadedUrl
    row.photo_path = uploadedPath
  } else if (removePhoto) {
    row.photo_url = null
    row.photo_path = null
  }
  if (posterUpload.url) {
    row.poster_url = posterUpload.url
    row.poster_path = posterUpload.path
  } else if (removePoster) {
    row.poster_url = null
    row.poster_path = null
  }

  let previousPath: string | null = null
  let previousPosterPath: string | null = null
  if (id) {
    const { data: existing } = await supabase.from('contestants').select('photo_path, poster_path').eq('id', id).maybeSingle()
    previousPath = (existing?.photo_path as string | null) ?? null
    previousPosterPath = (existing?.poster_path as string | null) ?? null
  }

  const result = id
    ? await supabase.from('contestants').update(row).eq('id', id).select('id').single()
    : await supabase.from('contestants').insert(row).select('id').single()

  if (result.error) {
    if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded)
    const message = friendlyDbError(result.error)
    return { ok: false, error: message, fieldErrors: message.includes('slug') ? { slug: message } : undefined }
  }

  // Only files this app uploaded have a storage path; seeded images
  // (/nominees/…, /posters/…) live in the site's public folder.
  const stale = [
    previousPath && (uploadedPath || removePhoto) ? previousPath : null,
    previousPosterPath && (posterUpload.path || removePoster) ? previousPosterPath : null,
  ].filter((x): x is string => Boolean(x))
  if (stale.length) await supabase.storage.from(BUCKET).remove(stale)
  afterMutation()
  return { ok: true, message: id ? 'Nominee updated.' : 'Nominee added.', data: { id: result.data.id as string } }
}

export async function setContestantActive(id: string, active: boolean): Promise<ActionResult> {
  const auth = await authorizeAdmin()
  if (!auth.ok) return auth
  if (!isUuid(id)) return { ok: false, error: 'Invalid nominee.' }
  const supabase = await createSessionClient()
  const { error } = await supabase.from('contestants').update({ is_active: active }).eq('id', id)
  if (error) return { ok: false, error: friendlyDbError(error) }
  afterMutation()
  return { ok: true, message: active ? 'Nominee is visible again.' : 'Nominee hidden from the public site.' }
}

/** Permanently delete a nominee. Refused once payments reference them. */
export async function deleteContestant(id: string): Promise<ActionResult> {
  const auth = await authorizeAdmin()
  if (!auth.ok) return auth
  if (!isUuid(id)) return { ok: false, error: 'Invalid nominee.' }
  const supabase = await createSessionClient()
  const { data: existing } = await supabase.from('contestants').select('photo_path, poster_path').eq('id', id).maybeSingle()
  const { error } = await supabase.from('contestants').delete().eq('id', id)
  if (error) {
    if (error.code === '23503') {
      return {
        ok: false,
        error: 'This nominee has payment submissions, so it cannot be deleted. Deactivate it instead to hide it.',
      }
    }
    return { ok: false, error: friendlyDbError(error) }
  }
  const files = [existing?.photo_path, existing?.poster_path].filter((x): x is string => typeof x === 'string' && x !== '')
  if (files.length) await supabase.storage.from(BUCKET).remove(files)
  afterMutation()
  return { ok: true, message: 'Nominee deleted.' }
}
