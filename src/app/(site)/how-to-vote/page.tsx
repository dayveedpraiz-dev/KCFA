import { CircleCheck, CircleX, Landmark, Receipt, ShieldCheck, Smartphone } from 'lucide-react'
import type { Metadata } from 'next'
import { PageHeader } from '@/components/site/page-header'
import { ButtonLink } from '@/components/ui/button'
import { Container } from '@/components/ui/primitives'
import { VOTE_STEPS } from '@/lib/content'

export const metadata: Metadata = {
  title: 'How to Vote',
  description: 'Step-by-step guide to voting in KCFA 2026: ₦100 per vote, paid by bank transfer and verified by the organisers.',
}

const PRICES = [1, 5, 10, 50, 100]

const DOS = [
  'Pay into the account shown on your chosen nominee’s voting page.',
  'Transfer the exact total shown — no more, no less.',
  'Enter the name on the account you paid from, so we can match your transfer.',
  'Upload a clear screenshot or PDF of the successful receipt.',
]
const DONTS = [
  'Don’t pay into account numbers sent to you privately.',
  'Don’t reuse one bank receipt for more than one submission.',
  'Don’t upload edited, cropped-out or pending transfer receipts.',
  'Don’t pay before voting opens or after it closes — those payments can’t be counted.',
]

export default function HowToVotePage() {
  return (
    <>
      <PageHeader
        eyebrow="Voting guide"
        title="How to"
        accent="vote"
        description="Voting is by direct bank transfer — no card details, no sign-up. Every payment is checked by a person before it counts."
      >
        <ButtonLink href="/nominees" variant="vote" size="lg">
          Choose a nominee
        </ButtonLink>
      </PageHeader>

      <section className="py-16">
        <Container>
          <ol className="grid gap-5 md:grid-cols-2">
            {VOTE_STEPS.map((s, i) => {
              const Icon = [Smartphone, Receipt, Landmark, ShieldCheck][i]!
              return (
                <li key={s.title} data-reveal className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-ink-850 p-7 sm:p-9">
                  <span className="absolute -right-2 -top-6 font-display text-[9rem] leading-none text-white/[0.03]" aria-hidden>
                    {i + 1}
                  </span>
                  <Icon className="size-8 text-gold-400" aria-hidden />
                  <p className="mt-6 text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">Step {i + 1}</p>
                  <h2 className="mt-2 font-display text-3xl uppercase">{s.title}</h2>
                  <p className="mt-3 leading-relaxed text-mist">{s.body}</p>
                </li>
              )
            })}
          </ol>
        </Container>
      </section>

      <section className="border-y border-white/[0.06] bg-ink-950/50 py-16">
        <Container className="grid gap-12 grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-4xl uppercase leading-none">
              Simple <span className="text-gold-metal">pricing</span>
            </h2>
            <p className="mt-4 leading-relaxed text-mist">
              One vote is ₦100. Choose any number of votes on the voting page and the total is calculated for you. You can vote
              as many times as you like.
            </p>
          </div>
          <div className="lg:col-span-7">
            <table className="w-full overflow-hidden rounded-2xl border border-white/[0.08] text-left">
              <thead className="bg-white/[0.04] text-xs uppercase tracking-[0.2em] text-smoke">
                <tr>
                  <th className="px-5 py-3 font-semibold">Votes</th>
                  <th className="px-5 py-3 text-right font-semibold">You transfer</th>
                </tr>
              </thead>
              <tbody>
                {PRICES.map((n) => (
                  <tr key={n} className="border-t border-white/[0.06]">
                    <td className="px-5 py-4 font-display text-2xl">{n.toLocaleString('en-NG')}</td>
                    <td className="px-5 py-4 text-right font-display text-2xl text-gold-200">₦{(n * 100).toLocaleString('en-NG')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-smoke">Prices shown at ₦100 per vote. The live price is always shown on the voting page.</p>
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.04] p-7">
            <h2 className="font-display text-2xl uppercase text-emerald-200">Do</h2>
            <ul className="mt-5 space-y-3">
              {DOS.map((d) => (
                <li key={d} className="flex gap-3 text-sm leading-relaxed text-ivory/85">
                  <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-300" aria-hidden />
                  {d}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-ember-500/25 bg-ember-500/[0.04] p-7">
            <h2 className="font-display text-2xl uppercase text-ember-300">Don’t</h2>
            <ul className="mt-5 space-y-3">
              {DONTS.map((d) => (
                <li key={d} className="flex gap-3 text-sm leading-relaxed text-ivory/85">
                  <CircleX className="mt-0.5 size-5 shrink-0 text-ember-300" aria-hidden />
                  {d}
                </li>
              ))}
            </ul>
          </div>
        </Container>
        <Container className="mt-12 text-center">
          <p className="text-mist">Already voted?</p>
          <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/track" variant="outline">
              Track my vote
            </ButtonLink>
            <ButtonLink href="/faq" variant="subtle">
              Read the FAQ
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  )
}
