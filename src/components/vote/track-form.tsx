'use client'

import { CircleCheck, CircleX, Hourglass, SearchX } from 'lucide-react'
import Link from 'next/link'
import { useActionState } from 'react'
import { trackVote } from '@/app/(site)/vote/actions'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Field, Input } from '@/components/ui/primitives'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import type { TrackState } from '@/lib/vote-types'
import { submitWithoutReset } from '@/lib/submit-without-reset'

const STATUS = {
  pending: {
    Icon: Hourglass,
    tone: 'amber' as const,
    label: 'Pending verification',
    text: 'Your payment is waiting to be checked by an administrator. Votes are added once it is approved.',
  },
  approved: {
    Icon: CircleCheck,
    tone: 'green' as const,
    label: 'Approved',
    text: 'Your payment was verified and the votes have been added to the leaderboard. Thank you!',
  },
  rejected: {
    Icon: CircleX,
    tone: 'red' as const,
    label: 'Rejected',
    text: 'This payment could not be verified, so no votes were added.',
  },
}

export function TrackForm({ initialReference }: { initialReference: string }) {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackVote, { status: 'idle' })
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {}

  return (
    <div className="grid gap-8 grid-cols-1 lg:grid-cols-12">
      <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5 rounded-3xl border border-white/[0.08] bg-ink-850/70 p-6 sm:p-8 lg:col-span-5">
        <Field label="Payment reference" htmlFor="referenceCode" error={errors.referenceCode} hint="Starts with KCFA-, shown after you submitted.">
          <Input
            id="referenceCode"
            name="referenceCode"
            defaultValue={initialReference}
            placeholder="KCFA-XXXXXXXX"
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase tracking-wider"
            required
            aria-invalid={Boolean(errors.referenceCode)}
          />
        </Field>
        <Button type="submit" variant="gold" className="w-full" loading={pending}>
          Check status
        </Button>
        {state.status === 'error' && !state.fieldErrors && <Alert tone="red">{state.error}</Alert>}
      </form>

      <div className="lg:col-span-7" aria-live="polite">
        {state.status === 'found' ? (
          (() => {
            const r = state.result
            const s = STATUS[r.status]
            return (
              <div className="rounded-3xl border border-white/[0.08] bg-ink-850/70 p-6 sm:p-8">
                <div className="flex items-center gap-4">
                  <s.Icon
                    className={
                      r.status === 'approved' ? 'size-10 text-emerald-300' : r.status === 'rejected' ? 'size-10 text-ember-300' : 'size-10 text-amber-200'
                    }
                    aria-hidden
                  />
                  <div>
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <p className="mt-2 font-display text-3xl tracking-wider text-gold-200">{r.referenceCode}</p>
                  </div>
                </div>
                <p className="mt-5 leading-relaxed text-mist">{s.text}</p>
                {r.status === 'rejected' && r.rejectionReason && (
                  <Alert tone="red" className="mt-4" title="Reason given">
                    {r.rejectionReason}
                  </Alert>
                )}
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/[0.07] pt-6 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-smoke">Nominee</dt>
                    <dd className="font-semibold">{r.contestantName}</dd>
                  </div>
                  <div>
                    <dt className="text-smoke">Votes</dt>
                    <dd className="font-semibold tabular-nums">{formatNumber(r.votes)}</dd>
                  </div>
                  <div>
                    <dt className="text-smoke">Amount</dt>
                    <dd className="font-semibold tabular-nums">{formatNaira(r.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-smoke">Submitted</dt>
                    <dd className="font-semibold">{formatDateTime(r.submittedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-smoke">Reviewed</dt>
                    <dd className="font-semibold">{r.reviewedAt ? formatDateTime(r.reviewedAt) : 'Not yet'}</dd>
                  </div>
                </dl>
                {r.status === 'rejected' && (
                  <p className="mt-6 text-sm text-mist">
                    If you believe this is a mistake, contact the organisers with your reference and receipt, or{' '}
                    <Link href="/nominees" className="font-semibold text-gold-300 underline">
                      submit a new vote
                    </Link>
                    .
                  </p>
                )}
              </div>
            )
          })()
        ) : state.status === 'not_found' ? (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 p-10 text-center">
            <SearchX className="size-10 text-smoke" aria-hidden />
            <p className="mt-4 font-display text-2xl uppercase">No submission found</p>
            <p className="mt-2 max-w-sm text-sm text-mist">
              Check the reference matches the one shown after you submitted your receipt (it starts with KCFA-).
            </p>
          </div>
        ) : (
          <div className="flex h-full flex-col justify-center rounded-3xl border border-dashed border-white/10 p-10">
            <p className="font-display text-2xl uppercase text-ivory/80">What the statuses mean</p>
            <ul className="mt-5 space-y-4">
              {Object.values(STATUS).map((s) => (
                <li key={s.label} className="flex gap-3">
                  <s.Icon className="mt-0.5 size-5 shrink-0 text-gold-400" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold">{s.label}</p>
                    <p className="text-sm text-mist">{s.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
