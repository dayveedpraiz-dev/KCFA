'use client'

import { Check, ChevronLeft, Clock, Hourglass, Landmark, Minus, Plus, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { toast } from 'sonner'
import { createPaymentReference, submitVote } from '@/app/(site)/vote/actions'
import { NomineePhoto } from '@/components/site/nominee-card'
import { Button, ButtonLink, buttonClass } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/client'
import { Alert, Badge, Field, Input } from '@/components/ui/primitives'
import { ReceiptDropzone } from '@/components/vote/receipt-dropzone'
import { cn } from '@/lib/cn'
import { fieldErrors, voteSubmissionSchema } from '@/lib/validation'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import { QUICK_VOTE_AMOUNTS } from '@/lib/site'
import type { PublicPaymentAccount } from '@/lib/types'
import type { SubmitVoteState } from '@/lib/vote-types'

type Step = 'amount' | 'pay' | 'proof'
type Saved = { step: Step; quantity: string; reference: string | null }

export type VoteFlowProps = {
  contestant: { id: string; slug: string; name: string; photo_url: string | null; categoryName: string | null }
  account: PublicPaymentAccount
  price: number
  minVotes: number
  maxVotes: number
  /** Dev-only design preview: everything renders, nothing can be submitted. */
  preview?: boolean
}

const noopSubscribe = () => () => {}
/** false during SSR and hydration, true afterwards. */
function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
}

function readSaved(key: string): Saved | null {
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<Saved>
    if (!v || !['amount', 'pay', 'proof'].includes(v.step as string)) return null
    if (typeof v.quantity !== 'string') return null
    const reference = typeof v.reference === 'string' && /^KCFA-[A-Z0-9]{8}$/.test(v.reference) ? v.reference : null
    return { step: reference ? (v.step as Step) : 'amount', quantity: v.quantity, reference }
  } catch {
    return null
  }
}

/**
 * Wrapper: the inner flow first renders exactly what the server rendered,
 * then remounts once hydrated so it can restore progress saved in
 * sessionStorage (voters often leave to their bank app and come back).
 */
/** Scroll the window (never a clipped ancestor) so `el` sits just below the sticky header. */
function scrollToTop(el: HTMLElement | null) {
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY - 96
  if (Math.abs(window.scrollY - top) < 8) return
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
}

export function VoteFlow(props: VoteFlowProps) {
  const hydrated = useHydrated()
  const [round, setRound] = useState(0)
  return (
    <VoteFlowInner
      key={`${hydrated ? 'client' : 'server'}-${round}`}
      restore={hydrated}
      onRestart={() => setRound((r) => r + 1)}
      {...props}
    />
  )
}

const STEPS: { id: Step | 'done'; label: string }[] = [
  { id: 'amount', label: 'Votes' },
  { id: 'pay', label: 'Pay' },
  { id: 'proof', label: 'Receipt' },
  { id: 'done', label: 'Verify' },
]

function Stepper({ current }: { current: Step | 'done' }) {
  const index = STEPS.findIndex((s) => s.id === current)
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Voting progress">
      {STEPS.map((s, i) => {
        const done = i < index
        const active = i === index
        return (
          <li key={s.id} aria-current={active ? 'step' : undefined}>
            <div className={cn('h-1 rounded-full transition-colors duration-500', done || active ? 'bg-gold-500' : 'bg-white/10')} />
            <p
              className={cn(
                'mt-2 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.2em]',
                active ? 'text-gold-200' : done ? 'text-ivory/70' : 'text-smoke',
              )}
            >
              {done ? <Check className="size-3.5 text-gold-400" aria-hidden /> : <span className="tabular-nums">{i + 1}</span>}
              {s.label}
            </p>
          </li>
        )
      })}
    </ol>
  )
}

function VoteFlowInner({
  restore,
  onRestart,
  contestant,
  account,
  price,
  minVotes,
  maxVotes,
  preview = false,
}: VoteFlowProps & { restore: boolean; onRestart: () => void }) {
  const storageKey = `kcfa:vote:${contestant.id}`
  const [saved] = useState(() => (restore ? readSaved(storageKey) : null))
  const [step, setStep] = useState<Step>(saved?.step ?? 'amount')
  const [quantity, setQuantity] = useState(saved?.quantity ?? String(Math.max(1, minVotes)))
  const [reference, setReference] = useState<string | null>(saved?.reference ?? null)
  const [receipt, setReceipt] = useState<File | null>(null)
  const [receiptError, setReceiptError] = useState<string | undefined>()
  const [refLoading, setRefLoading] = useState(false)
  const [clientErrors, setClientErrors] = useState<Record<string, string> | null>(null)
  const [state, formAction, pending] = useActionState<SubmitVoteState, FormData>(submitVote, { status: 'idle' })
  const topRef = useRef<HTMLDivElement>(null)

  const success = state.status === 'success' ? state.vote : null
  const serverErrors = state.status === 'error' ? (state.fieldErrors ?? {}) : {}
  const errors: Record<string, string | undefined> = clientErrors ?? serverErrors

  // ---- quantity maths (display only: the server recomputes everything)
  const qty = /^\d{1,7}$/.test(quantity.trim()) ? Number(quantity.trim()) : NaN
  const qtyError =
    quantity.trim() === ''
      ? 'Enter the number of votes you want to buy.'
      : Number.isNaN(qty)
        ? 'Votes must be a positive whole number.'
        : qty < minVotes
          ? `The minimum is ${plural(minVotes)}.`
          : qty > maxVotes
            ? `The maximum is ${formatNumber(maxVotes)} votes per payment.`
            : null
  const validQty = qtyError === null
  const total = validQty ? qty * price : 0

  // ---- persistence
  useEffect(() => {
    if (!restore || success) return
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ step, quantity, reference } satisfies Saved))
    } catch {
      /* storage unavailable (private mode) */
    }
  }, [restore, success, storageKey, step, quantity, reference])

  useEffect(() => {
    if (!success) return
    try {
      window.sessionStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
    toast.success('Payment submitted for verification')
    scrollToTop(topRef.current)
  }, [success, storageKey])

  useEffect(() => {
    if (state.status === 'error') toast.error(state.error)
  }, [state])

  function goTo(next: Step) {
    setStep(next)
    requestAnimationFrame(() => scrollToTop(topRef.current))
  }

  async function continueToPayment() {
    if (!validQty) return
    if (!reference) {
      setRefLoading(true)
      try {
        setReference(await createPaymentReference())
      } catch {
        toast.error('Could not generate your payment reference. Check your connection and try again.')
        return
      } finally {
        setRefLoading(false)
      }
    }
    goTo('pay')
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    // Same rules the server applies, so voters see every problem at once.
    const parsed = voteSubmissionSchema.safeParse(Object.fromEntries(fd))
    const found: Record<string, string> = parsed.success ? {} : fieldErrors(parsed.error)
    if (parsed.success && parsed.data.amountTransferred !== total) {
      found.amountTransferred = `For ${plural(qty)} the amount must be exactly ${formatNaira(total)}. If you sent a different amount, contact the organisers instead of submitting.`
    }
    if (!receipt) setReceiptError('Please upload a screenshot or PDF of your transfer receipt.')
    if (Object.keys(found).length > 0 || !receipt) {
      setClientErrors(found)
      const first = Object.keys(found).find((k) => form.elements.namedItem(k)) ?? (!receipt ? 'receipt' : undefined)
      const target = first ? form.querySelector<HTMLElement>(`[name="${first}"]`) : null
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    setClientErrors(null)
    fd.set('receipt', receipt)
    startTransition(() => formAction(fd))
  }

  function restart() {
    try {
      window.sessionStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
    onRestart()
  }

  const current: Step | 'done' = success ? 'done' : step

  return (
    <div className="grid gap-8 grid-cols-1 lg:grid-cols-12 lg:gap-10">
      {/* ------------------------------------------------ summary card */}
      <aside className="lg:col-span-4">
        <div className="rounded-3xl border border-white/[0.08] bg-ink-850/80 p-4 lg:sticky lg:top-28">
          <div className="flex gap-4 lg:block">
            <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-2xl lg:w-full">
              <NomineePhoto contestant={contestant} sizes="(min-width: 1024px) 30vw, 96px" priority />
            </div>
            <div className="min-w-0 lg:mt-4">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.25em] text-gold-400">You are voting for</p>
              <p className="mt-1 font-display text-3xl uppercase leading-none">{contestant.name}</p>
              {contestant.categoryName && <p className="mt-1.5 text-sm text-mist">{contestant.categoryName}</p>}
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/[0.07] text-center">
            <div className="bg-ink-900 px-3 py-3">
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.25em] text-smoke">Votes</dt>
              <dd className="mt-1 font-display text-2xl tabular-nums">{validQty ? formatNumber(qty) : '—'}</dd>
            </div>
            <div className="bg-ink-900 px-3 py-3">
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.25em] text-smoke">Total</dt>
              <dd className="mt-1 font-display text-2xl tabular-nums text-gold-metal">{validQty ? formatNaira(total) : '—'}</dd>
            </div>
          </dl>
          <p className="mt-4 flex gap-2 text-xs leading-relaxed text-smoke">
            <ShieldCheck className="size-4 shrink-0 text-gold-400" aria-hidden />
            Votes are added only after an administrator confirms your transfer. Uploading a receipt alone does not add votes.
          </p>
        </div>
      </aside>

      {/* ------------------------------------------------- main panel */}
      <div className="lg:col-span-8" ref={topRef} style={{ scrollMarginTop: '7rem' }}>
        <Stepper current={current} />

        {/* ===================== DONE ===================== */}
        {success && (
          <div className="mt-8 rounded-3xl border border-amber-500/30 bg-gradient-to-b from-amber-500/[0.08] to-transparent p-6 sm:p-10">
            <div className="flex size-14 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/15">
              <Hourglass className="size-7 text-amber-200" aria-hidden />
            </div>
            <Badge tone="amber" className="mt-6">
              Pending verification
            </Badge>
            <h2 className="mt-4 font-display text-4xl uppercase leading-none sm:text-5xl">Payment submitted</h2>
            <p className="mt-4 max-w-xl leading-relaxed text-mist">
              Thank you! Your {plural(success.votes)} for <strong className="text-ivory">{success.contestantName}</strong> will
              be added to the leaderboard as soon as an administrator verifies your transfer. If anything does not match, the
              submission will be rejected and no votes are added.
            </p>
            <div className="mt-8 rounded-2xl border border-white/10 bg-ink-950/60 p-5">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.25em] text-smoke">Your payment reference</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-display text-3xl tracking-wider text-gold-200">{success.referenceCode}</span>
                <CopyButton value={success.referenceCode} toastMessage="Reference copied" />
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-smoke">Nominee</dt>
                  <dd className="font-semibold">{success.contestantName}</dd>
                </div>
                <div>
                  <dt className="text-smoke">Votes</dt>
                  <dd className="font-semibold tabular-nums">{formatNumber(success.votes)}</dd>
                </div>
                <div>
                  <dt className="text-smoke">Amount</dt>
                  <dd className="font-semibold tabular-nums">{formatNaira(success.amount)}</dd>
                </div>
                <div>
                  <dt className="text-smoke">Submitted</dt>
                  <dd className="font-semibold">{formatDateTime(success.submittedAt)}</dd>
                </div>
              </dl>
            </div>
            <p className="mt-4 text-xs text-smoke">Keep this reference. You will need it, with your e-mail, to track your vote.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={`/track?ref=${success.referenceCode}`} variant="gold">
                Track my vote
              </ButtonLink>
              <Button type="button" variant="vote" onClick={restart}>
                Vote again
              </Button>
              <ButtonLink href="/leaderboard" variant="subtle">
                Leaderboard
              </ButtonLink>
            </div>
          </div>
        )}

        {/* ===================== STEP 1 ===================== */}
        {!success && step === 'amount' && (
          <section className="mt-8" aria-labelledby="step-amount">
            <h2 id="step-amount" className="font-display text-4xl uppercase leading-none sm:text-5xl">
              How many votes?
            </h2>
            <p className="mt-3 text-mist">
              Each vote costs <strong className="text-ivory">{formatNaira(price)}</strong>. Buy as many as you like in one payment.
            </p>

            <div className="mt-8 rounded-3xl border border-white/[0.08] bg-ink-850/70 p-5 sm:p-8">
              <label htmlFor="quantity" className="text-sm font-semibold text-ivory/90">
                Number of votes
              </label>
              <div className="mt-3 flex items-stretch gap-3">
                <button
                  type="button"
                  aria-label="Remove one vote"
                  onClick={() => setQuantity(String(Math.max(minVotes, (Number.isNaN(qty) ? minVotes : qty) - 1)))}
                  className="flex w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-ink-950 text-ivory transition-colors hover:border-gold-500/50 hover:text-gold-200"
                >
                  <Minus className="size-5" aria-hidden />
                </button>
                <input
                  id="quantity"
                  inputMode="numeric"
                  autoComplete="off"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value.replace(/\s/g, '').slice(0, 8))}
                  aria-invalid={!validQty}
                  aria-describedby="quantity-help"
                  className="h-16 min-w-0 flex-1 rounded-2xl border border-white/10 bg-ink-950 text-center font-display text-4xl tabular-nums text-ivory focus:border-gold-500/70 focus:outline-none focus:ring-2 focus:ring-gold-500/20 aria-[invalid=true]:border-ember-500/70"
                />
                <button
                  type="button"
                  aria-label="Add one vote"
                  onClick={() => setQuantity(String(Math.min(maxVotes, (Number.isNaN(qty) ? 0 : qty) + 1)))}
                  className="flex w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-ink-950 text-ivory transition-colors hover:border-gold-500/50 hover:text-gold-200"
                >
                  <Plus className="size-5" aria-hidden />
                </button>
              </div>
              <p id="quantity-help" className={cn('mt-2 text-sm', validQty ? 'text-smoke' : 'text-ember-300')} role={validQty ? undefined : 'alert'}>
                {qtyError ?? `${formatNaira(price)} × ${formatNumber(qty)} = ${formatNaira(total)}`}
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                {QUICK_VOTE_AMOUNTS.filter((n) => n >= minVotes && n <= maxVotes).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuantity(String(n))}
                    className={cn(
                      'rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                      qty === n
                        ? 'border-gold-400 bg-gold-500/15 text-gold-100'
                        : 'border-white/10 bg-white/[0.03] text-ivory/80 hover:border-gold-500/40',
                    )}
                  >
                    {formatNumber(n)} · {formatNaira(n * price)}
                  </button>
                ))}
              </div>

              <div className="mt-8 flex flex-col items-start justify-between gap-5 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-end">
                <div>
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.25em] text-smoke">Amount to transfer</p>
                  <p className="mt-1 font-display text-6xl leading-none tabular-nums text-gold-metal">
                    {validQty ? formatNaira(total) : '₦—'}
                  </p>
                </div>
                <Button type="button" variant="vote" size="lg" disabled={!validQty} loading={refLoading} onClick={continueToPayment}>
                  Continue to payment
                </Button>
              </div>
            </div>
          </section>
        )}

        {/* ===================== STEP 2 ===================== */}
        {!success && step === 'pay' && reference && (
          <section className="mt-8" aria-labelledby="step-pay">
            <button
              type="button"
              onClick={() => goTo('amount')}
              className="inline-flex items-center gap-1 text-sm font-semibold text-mist hover:text-gold-200"
            >
              <ChevronLeft className="size-4" aria-hidden /> Change votes
            </button>
            <h2 id="step-pay" className="mt-3 font-display text-4xl uppercase leading-none sm:text-5xl">
              Make your transfer
            </h2>
            <p className="mt-3 text-mist">
              Transfer <strong className="text-ivory">exactly {formatNaira(total)}</strong> to the account below from your bank
              app, USSD or POS.
            </p>

            <div className="relative mt-8 overflow-hidden rounded-3xl border border-gold-500/35 bg-[radial-gradient(ellipse_at_top_right,rgb(212_175_55/0.22),transparent_60%),linear-gradient(140deg,#1a1a1a,#0a0a0a)] p-6 shadow-[0_30px_80px_-40px_rgb(212_175_55/0.5)] sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl border border-gold-500/40 bg-gold-500/10">
                    <Landmark className="size-5 text-gold-300" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-smoke">Bank</p>
                    <p className="text-lg font-bold text-ivory">{account.bank_name}</p>
                  </div>
                </div>
                <Badge tone="gold">For {contestant.name}</Badge>
              </div>

              <div className="mt-8">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-smoke">Account number</p>
                <div className="mt-1 flex flex-wrap items-center gap-4">
                  <span className="font-display text-5xl tracking-[0.08em] tabular-nums text-gold-metal sm:text-6xl">
                    {account.account_number}
                  </span>
                  <CopyButton value={account.account_number} label="Copy number" toastMessage="Account number copied" />
                </div>
              </div>
              <div className="mt-6">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-smoke">Account name</p>
                <p className="mt-1 text-xl font-bold text-ivory">{account.account_name}</p>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-smoke">Amount</p>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <span className="font-display text-3xl tabular-nums">{formatNaira(total)}</span>
                    <CopyButton value={String(total)} toastMessage="Amount copied" />
                  </div>
                </div>
                <div className="rounded-2xl border border-ember-500/40 bg-ember-500/[0.07] p-4">
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-ember-300">Narration / remark</p>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <span className="font-display text-2xl tracking-wider text-ivory">{reference}</span>
                    <CopyButton value={reference} toastMessage="Reference copied" />
                  </div>
                </div>
              </div>
            </div>

            <ol className="mt-8 space-y-3 text-sm leading-relaxed text-ivory/85">
              {[
                <>Open your bank app and send <strong>exactly {formatNaira(total)}</strong> to the account above.</>,
                <>
                  In the narration / remark, type <strong className="text-gold-200">{reference}</strong>. If your bank app
                  will not accept it, type <strong className="text-ivory">{contestant.name}</strong> instead.
                </>,
                <>Take a screenshot of the successful transfer receipt (or download the PDF).</>,
                <>Come back here and tap “I have made the transfer” to upload it.</>,
              ].map((item, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gold-500/15 text-xs font-bold text-gold-300">
                    {i + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>

            <Alert tone="red" className="mt-6" title="Only pay into the account shown on this page">
              Payments for {contestant.name} go to {account.bank_name} · {account.account_name}. Organisers will never ask you to
              pay into a different account by phone or chat.
            </Alert>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button type="button" variant="vote" size="lg" onClick={() => goTo('proof')}>
                I have made the transfer
              </Button>
              <p className="flex items-center gap-2 text-xs text-smoke sm:ml-2">
                <Clock className="size-4" aria-hidden /> Your progress is saved on this device if you switch apps.
              </p>
            </div>
          </section>
        )}

        {/* ===================== STEP 3 ===================== */}
        {!success && step === 'proof' && reference && (
          <section className="mt-8" aria-labelledby="step-proof">
            <button
              type="button"
              onClick={() => goTo('pay')}
              className="inline-flex items-center gap-1 text-sm font-semibold text-mist hover:text-gold-200"
            >
              <ChevronLeft className="size-4" aria-hidden /> Back to payment details
            </button>
            <h2 id="step-proof" className="mt-3 font-display text-4xl uppercase leading-none sm:text-5xl">
              Upload your receipt
            </h2>
            <p className="mt-3 text-mist">
              Tell us who paid and attach the receipt for your {formatNaira(total)} transfer (reference{' '}
              <span className="font-semibold text-gold-200">{reference}</span>).
            </p>

            {state.status === 'error' && (
              <Alert tone="red" className="mt-6" title="We couldn’t submit your payment">
                <p>{state.error}</p>
                {state.code === 'AMOUNT_MISMATCH' && (
                  <button type="button" onClick={() => window.location.reload()} className="mt-2 font-semibold underline">
                    Reload to see the current vote price
                  </button>
                )}
                {state.code === 'DUPLICATE_REFERENCE' && (
                  <Link href={`/track?ref=${reference}`} className="mt-2 inline-block font-semibold underline">
                    Check the status of {reference}
                  </Link>
                )}
                {state.code === 'VOTING_CLOSED' && (
                  <Link href="/leaderboard" className="mt-2 inline-block font-semibold underline">
                    See the leaderboard
                  </Link>
                )}
                {errors.quantity && (
                  <button type="button" onClick={() => goTo('amount')} className="mt-2 font-semibold underline">
                    Change the number of votes
                  </button>
                )}
              </Alert>
            )}

            {preview && (
              <Alert tone="gold" className="mt-6" title="Design preview">
                This page is running without the database, so submissions are switched off.
              </Alert>
            )}

            <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6 rounded-3xl border border-white/[0.08] bg-ink-850/70 p-5 sm:p-8">
              <input type="hidden" name="contestantId" value={contestant.id} />
              <input type="hidden" name="quantity" value={validQty ? qty : ''} />
              <input type="hidden" name="referenceCode" value={reference} />
              {/* Honeypot for bots: hidden from people and assistive tech. */}
              <div className="absolute -left-[9999px] size-px overflow-hidden" aria-hidden>
                <label htmlFor="company">Company</label>
                <input id="company" name="company" tabIndex={-1} autoComplete="off" />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full name" htmlFor="voterName" error={errors.voterName}>
                  <Input id="voterName" name="voterName" autoComplete="name" required maxLength={100} aria-invalid={Boolean(errors.voterName)} />
                </Field>
                <Field label="E-mail address" htmlFor="voterEmail" error={errors.voterEmail} hint="Used to track your vote. Never shown publicly.">
                  <Input
                    id="voterEmail"
                    name="voterEmail"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    aria-invalid={Boolean(errors.voterEmail)}
                  />
                </Field>
                <Field label="Phone number" htmlFor="voterPhone" optional error={errors.voterPhone}>
                  <Input id="voterPhone" name="voterPhone" type="tel" autoComplete="tel" maxLength={20} aria-invalid={Boolean(errors.voterPhone)} />
                </Field>
                <Field
                  label="Name on the paying account"
                  htmlFor="senderAccountName"
                  optional
                  error={errors.senderAccountName}
                  hint="If you paid from someone else’s account."
                >
                  <Input id="senderAccountName" name="senderAccountName" maxLength={100} aria-invalid={Boolean(errors.senderAccountName)} />
                </Field>
              </div>

              <Field
                label="Amount transferred (₦)"
                htmlFor="amountTransferred"
                error={errors.amountTransferred}
                hint={`Must be exactly ${formatNaira(total)} for ${plural(validQty ? qty : 0)}, as shown on your receipt.`}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold text-gold-300" aria-hidden>
                    ₦
                  </span>
                  <Input
                    id="amountTransferred"
                    name="amountTransferred"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    maxLength={13}
                    placeholder={String(total)}
                    className="pl-9 font-semibold tabular-nums"
                    aria-invalid={Boolean(errors.amountTransferred)}
                  />
                </div>
              </Field>

              <Field
                label="Bank transaction reference / session ID"
                htmlFor="bankReference"
                error={errors.bankReference}
                hint="Copy it from your receipt. Each transfer can only be submitted once."
              >
                <Input
                  id="bankReference"
                  name="bankReference"
                  required
                  maxLength={64}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono tracking-wide"
                  aria-invalid={Boolean(errors.bankReference)}
                />
              </Field>

              <div>
                <p className="mb-1.5 text-sm font-semibold text-ivory/90">Transfer receipt</p>
                <ReceiptDropzone
                  file={receipt}
                  onChange={(f) => {
                    setReceipt(f)
                    setReceiptError(undefined)
                  }}
                  error={receiptError ?? errors.receipt}
                  disabled={pending}
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-ink-950/50 p-4">
                <input type="checkbox" name="agree" value="on" required className="mt-1 size-4 shrink-0 accent-[#d4af37]" />
                <span className="text-sm leading-relaxed text-ivory/85">
                  I confirm I transferred <strong>{formatNaira(total)}</strong> to {account.account_name} ({account.bank_name}) for{' '}
                  {plural(validQty ? qty : 0)} for {contestant.name}, and that this receipt is genuine. I understand my votes count
                  only after the organisers verify the payment, and that payments are non-refundable.
                </span>
              </label>
              {errors.agree && <p className="-mt-3 text-sm text-ember-300">{errors.agree}</p>}

              <div className="flex flex-col gap-4 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-smoke">
                  By submitting you agree to the{' '}
                  <Link href="/terms" className="underline hover:text-gold-200">
                    voting terms
                  </Link>{' '}
                  and{' '}
                  <Link href="/privacy" className="underline hover:text-gold-200">
                    privacy notice
                  </Link>
                  .
                </p>
                <Button type="submit" variant="vote" size="lg" loading={pending} disabled={!validQty || preview}>
                  {pending ? 'Submitting…' : 'Submit for verification'}
                </Button>
              </div>
            </form>
          </section>
        )}

        {!success && step !== 'amount' && !reference && (
          <div className="mt-8">
            <Alert tone="neutral">Your session expired. Please choose your votes again.</Alert>
            <button type="button" onClick={() => goTo('amount')} className={buttonClass('outline', 'md', 'mt-4')}>
              Start again
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function plural(n: number) {
  return `${formatNumber(n)} vote${n === 1 ? '' : 's'}`
}
