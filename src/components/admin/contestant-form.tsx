'use client'

import { ImageUp } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { startTransition, useActionState, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { saveContestant } from '@/app/admin/actions/contestants'
import { useActionToast } from '@/components/admin/client'
import { Button } from '@/components/ui/button'
import { Alert, Field, Input, Select, Textarea, Toggle } from '@/components/ui/primitives'
import { compressImage } from '@/lib/compress-image'
import { slugify } from '@/lib/format'
import { PHOTO_RULES } from '@/lib/site'
import type { ActionResult, AdminContestant, Category, PaymentAccount } from '@/lib/types'

/** Total upload budget per save (the host rejects request bodies over 4.5 MB). */
const MAX_REQUEST_BYTES = 4 * 1024 * 1024

function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => {
    if (!url) return
    return () => URL.revokeObjectURL(url)
  }, [url])
  return url
}

/** One image slot (photo or official poster) with preview, replace and remove. */
function ImageSlot({
  label,
  name,
  current,
  file,
  removed,
  busy,
  aspect,
  error,
  onPick,
  onRemove,
}: {
  label: string
  name: string
  current: string | null
  file: File | null
  removed: boolean
  busy: boolean
  aspect: string
  error?: string
  onPick: (file: File | null) => void
  onRemove: () => void
}) {
  const preview = useObjectUrl(file)
  const shown = removed ? null : (preview ?? current)
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-ink-850/70 p-5">
      <p className="text-sm font-semibold">{label}</p>
      <div className={`mt-3 overflow-hidden rounded-xl border border-white/10 bg-ink-950 ${aspect}`}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- preview of local file or stored image
          <img src={shown} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-sm text-smoke">No {label.toLowerCase()}</div>
        )}
      </div>
      <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-full border border-gold-500/40 px-4 py-2 text-sm font-semibold text-gold-200 hover:bg-gold-500/10">
        <ImageUp className="size-4" aria-hidden />
        {busy ? 'Preparing…' : current || file ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
        <input
          type="file"
          name={name}
          accept={PHOTO_RULES.accept}
          className="sr-only"
          disabled={busy}
          onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        />
      </label>
      {(current || file) && !removed && (
        <button type="button" className="mt-2 w-full text-xs font-semibold text-ember-300 hover:underline" onClick={onRemove}>
          Remove {label.toLowerCase()}
        </button>
      )}
      <p className="mt-2 text-xs text-smoke">{PHOTO_RULES.label.replace(' · portrait 4:5 works best', '')}</p>
      {error && <p className="mt-1 text-sm text-ember-300">{error}</p>}
    </div>
  )
}

export function ContestantForm({
  contestant,
  categories,
  accounts,
  isSuperAdmin,
}: {
  contestant?: AdminContestant
  categories: Category[]
  accounts: PaymentAccount[]
  isSuperAdmin: boolean
}) {
  const router = useRouter()
  const [state, action, pending] = useActionState<ActionResult<{ id: string }> | null, FormData>(saveContestant, null)
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {}
  const [name, setName] = useState(contestant?.name ?? '')
  const [slug, setSlug] = useState(contestant?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(Boolean(contestant))
  const [short, setShort] = useState(contestant?.short_description ?? '')
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [poster, setPoster] = useState<File | null>(null)
  const [removePoster, setRemovePoster] = useState(false)
  const [busy, setBusy] = useState<'photo' | 'poster' | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  async function pick(kind: 'photo' | 'poster', f: File | null) {
    setLocalError(null)
    if (!f) return
    setBusy(kind)
    try {
      const ready = await compressImage(f, { maxEdge: kind === 'poster' ? 1800 : 1400, skipBelowBytes: 600 * 1024 })
      if (kind === 'photo') {
        setPhoto(ready)
        setRemovePhoto(false)
      } else {
        setPoster(ready)
        setRemovePoster(false)
      }
    } finally {
      setBusy(null)
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    // Send the downscaled images, not the originals picked in the inputs.
    fd.delete('photo')
    fd.delete('poster')
    if (photo) fd.set('photo', photo)
    if (poster) fd.set('poster', poster)
    const bytes = (photo?.size ?? 0) + (poster?.size ?? 0)
    if (bytes > MAX_REQUEST_BYTES) {
      setLocalError('The photo and poster together are too large for one save. Save them one at a time.')
      return
    }
    setLocalError(null)
    startTransition(() => action(fd))
  }

  const onSuccess = useCallback(() => {
    if (!contestant) router.push('/admin/contestants')
    else router.refresh()
  }, [contestant, router])
  useActionToast(state, onSuccess)

  const defaultAccount = accounts.find((a) => a.is_default)
  const assigned = accounts.find((a) => a.id === contestant?.payment_account_id)

  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-6 grid-cols-1 xl:grid-cols-12">
      {contestant && <input type="hidden" name="id" value={contestant.id} />}
      <input type="hidden" name="removePhoto" value={removePhoto ? 'on' : ''} />
      <input type="hidden" name="removePoster" value={removePoster ? 'on' : ''} />

      <div className="space-y-5 rounded-2xl border border-white/[0.07] bg-ink-850/70 p-5 sm:p-6 xl:col-span-8">
        {state && !state.ok && !state.fieldErrors && <Alert tone="red">{state.error}</Alert>}
        {localError && <Alert tone="red">{localError}</Alert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Brand name (shown publicly)" htmlFor="name" error={errors.name}>
            <Input
              id="name"
              name="name"
              required
              maxLength={120}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (!slugTouched) setSlug(slugify(e.target.value))
              }}
              aria-invalid={Boolean(errors.name)}
            />
          </Field>
          <Field label="URL slug" htmlFor="slug" error={errors.slug} hint={`/nominees/${slug || '…'}`}>
            <Input
              id="slug"
              name="slug"
              required
              maxLength={80}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(e.target.value.toLowerCase())
              }}
              aria-invalid={Boolean(errors.slug)}
            />
          </Field>
          <Field label="Contestant’s personal name" htmlFor="realName" optional error={errors.realName} hint="Leave empty unless supplied.">
            <Input id="realName" name="realName" maxLength={120} defaultValue={contestant?.real_name ?? ''} />
          </Field>
          <Field label="Category" htmlFor="categoryId" error={errors.categoryId}>
            <Select id="categoryId" name="categoryId" defaultValue={contestant?.category_id ?? ''}>
              <option value="">— Category to be announced —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Short description" htmlFor="shortDescription" optional error={errors.shortDescription} hint={`${short.length}/220 · shown on nominee cards`}>
          <Textarea
            id="shortDescription"
            name="shortDescription"
            maxLength={220}
            value={short}
            onChange={(e) => setShort(e.target.value)}
            className="min-h-20"
          />
        </Field>
        <Field label="Biography" htmlFor="bio" optional error={errors.bio} hint="Shown on the profile page. Leave a blank line between paragraphs.">
          <Textarea id="bio" name="bio" maxLength={5000} defaultValue={contestant?.bio ?? ''} className="min-h-40" />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Website / social link" htmlFor="socialUrl" optional error={errors.socialUrl}>
            <Input id="socialUrl" name="socialUrl" type="url" placeholder="https://instagram.com/…" defaultValue={contestant?.social_url ?? ''} />
          </Field>
          <Field label="Display order" htmlFor="sortOrder" error={errors.sortOrder} hint="Lower numbers appear first.">
            <Input id="sortOrder" name="sortOrder" type="number" min={0} max={100000} defaultValue={contestant?.sort_order ?? 0} />
          </Field>
        </div>
      </div>

      <div className="space-y-6 xl:col-span-4">
        <ImageSlot
          label="Photo"
          name="photo"
          current={contestant?.photo_url ?? null}
          file={photo}
          removed={removePhoto}
          busy={busy === 'photo'}
          aspect="aspect-[4/5]"
          error={errors.photo}
          onPick={(f) => pick('photo', f)}
          onRemove={() => {
            setPhoto(null)
            setRemovePhoto(true)
          }}
        />

        <ImageSlot
          label="Poster"
          name="poster"
          current={contestant?.poster_url ?? null}
          file={poster}
          removed={removePoster}
          busy={busy === 'poster'}
          aspect="aspect-[900/1150]"
          error={errors.poster}
          onPick={(f) => pick('poster', f)}
          onRemove={() => {
            setPoster(null)
            setRemovePoster(true)
          }}
        />

        <div className="space-y-4 rounded-2xl border border-white/[0.07] bg-ink-850/70 p-5">
          <Toggle name="isActive" label="Visible on the site" description="Hidden nominees cannot receive votes." defaultChecked={contestant?.is_active ?? true} />
          <Toggle name="isFeatured" label="Featured" description="Shown first on the home page." defaultChecked={contestant?.is_featured ?? false} />
        </div>

        <div className="rounded-2xl border border-gold-500/25 bg-gold-500/[0.04] p-5">
          <p className="text-sm font-semibold">Payment account</p>
          {isSuperAdmin ? (
            <>
              <Select name="paymentAccountId" defaultValue={contestant?.payment_account_id ?? 'default'} className="mt-3">
                <option value="default">
                  Default account{defaultAccount ? ` — ${defaultAccount.bank_name} ${defaultAccount.account_number}` : ''}
                </option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Only {a.label} — {a.bank_name} {a.account_number}
                    {a.is_active ? '' : ' (inactive)'}
                  </option>
                ))}
              </Select>
              <p className="mt-2 text-xs leading-relaxed text-smoke">
                A specific account is used exclusively for this nominee — voters never see the default account for them.
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-mist">
              {assigned
                ? `${assigned.label} — ${assigned.bank_name} ${assigned.account_number} (exclusive)`
                : `Default account${defaultAccount ? ` — ${defaultAccount.bank_name} ${defaultAccount.account_number}` : ''}`}
              <span className="mt-1 block text-xs text-smoke">Only a super admin can change this.</span>
            </p>
          )}
        </div>

        <Button type="submit" variant="gold" size="lg" className="w-full" loading={pending} disabled={busy !== null}>
          {contestant ? 'Save changes' : 'Add nominee'}
        </Button>
      </div>
    </form>
  )
}
