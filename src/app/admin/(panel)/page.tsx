import { ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { AdminPageHeader, EmptyState, Panel, StatCard, StatusBadge } from '@/components/admin/ui'
import { NomineePhoto } from '@/components/site/nominee-card'
import { Alert, Badge } from '@/components/ui/primitives'
import { requireAdminPage } from '@/lib/auth'
import { getAdminSettings, getDashboardStats, listAdminContestants, listTransactions } from '@/lib/data/admin'
import { formatDateTime, formatNaira, formatNumber, getVotingPhase, rankContestants } from '@/lib/format'

export const metadata: Metadata = { title: 'Overview' }

function lastDays(n: number): string[] {
  const out: string[] = []
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' })
  for (let i = n - 1; i >= 0; i--) out.push(fmt.format(new Date(Date.now() - i * 86_400_000)))
  return out
}

export default async function AdminOverviewPage() {
  const admin = await requireAdminPage()
  const [stats, pending, recent, contestants, settings] = await Promise.all([
    getDashboardStats(),
    listTransactions({ status: 'pending', pageSize: 6 }),
    listTransactions({ status: 'all', pageSize: 8 }),
    listAdminContestants(),
    getAdminSettings(),
  ])
  const ranked = rankContestants(contestants.filter((c) => c.is_active)).slice(0, 6)
  const phase = getVotingPhase(settings)
  const byDay = new Map(stats.daily.map((d) => [String(d.day).slice(0, 10), d]))
  const days = lastDays(14).map((day) => ({ day, votes: byDay.get(day)?.votes ?? 0, amount: byDay.get(day)?.amount ?? 0 }))
  const maxVotes = Math.max(1, ...days.map((d) => d.votes))

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={`Welcome${admin.full_name ? `, ${admin.full_name.split(' ')[0]}` : ''}`}
        description="Live overview of KCFA 2026 voting. All totals come from approved payments only."
        actions={
          <Badge tone={phase === 'open' ? 'green' : phase === 'results' ? 'gold' : 'neutral'}>
            {phase === 'open' ? 'Voting open' : phase === 'not_started' ? 'Not started' : phase === 'results' ? 'Results published' : 'Voting closed'}
          </Badge>
        }
      />

      {!stats.ledger_consistent && (
        <Alert tone="red" title="Vote ledger mismatch">
          The sum of nominee totals does not match the approved-votes ledger. Investigate before publishing results.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Nominees"
          value={formatNumber(stats.contestants_active)}
          hint={`${formatNumber(stats.contestants_total)} in total · ${formatNumber(stats.contestants_total - stats.contestants_active)} hidden`}
          href="/admin/contestants"
        />
        <StatCard
          label="Approved payments"
          value={formatNumber(stats.approved_count)}
          hint={`${formatNumber(stats.rejected_count)} rejected`}
          href="/admin/payments?status=approved"
        />
        <StatCard
          label="Pending review"
          value={formatNumber(stats.pending_count)}
          hint={`${formatNumber(stats.pending_votes)} votes · ${formatNaira(stats.pending_amount)}`}
          tone={stats.pending_count > 0 ? 'amber' : 'default'}
          href="/admin/payments?status=pending"
        />
        <StatCard label="Approved votes" value={formatNumber(stats.total_approved_votes)} hint={`+${formatNumber(stats.today_approved_votes)} today`} tone="gold" />
        <StatCard label="Verified revenue" value={formatNaira(stats.verified_amount)} hint={`${formatNumber(stats.approved_count)} approved payments`} tone="green" />
        <StatCard
          label="Submissions"
          value={formatNumber(stats.submissions_total)}
          hint={`${formatNumber(stats.today_submissions)} today · ${formatNumber(stats.rejected_count)} rejected`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Panel title="Approved votes · last 14 days" className="xl:col-span-3">
          <div className="flex h-48 items-end gap-1.5" aria-hidden>
            {days.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className="rounded-t-md bg-gradient-to-t from-gold-700 to-gold-400 transition-opacity group-hover:opacity-80"
                  style={{ height: `${Math.max(d.votes > 0 ? 4 : 1, (d.votes / maxVotes) * 100)}%` }}
                />
                <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink-950 px-2 py-1 text-[0.65rem] text-ivory group-hover:block">
                  {formatNumber(d.votes)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[0.65rem] text-smoke">
            <span>{days[0]?.day}</span>
            <span>Today</span>
          </div>
          <table className="sr-only">
            <caption>Approved votes per day</caption>
            <tbody>
              {days.map((d) => (
                <tr key={d.day}>
                  <th>{d.day}</th>
                  <td>{d.votes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel
          title="Top nominees"
          className="xl:col-span-2"
          actions={
            <Link href="/admin/results" className="text-xs font-semibold text-gold-300 hover:underline">
              Results
            </Link>
          }
        >
          {ranked.length === 0 ? (
            <p className="text-sm text-mist">No active nominees yet.</p>
          ) : (
            <ol className="space-y-3">
              {ranked.map((c) => (
                <li key={c.id} className="flex items-center gap-3">
                  <span className="w-6 text-center font-display text-lg text-gold-400">{c.total_votes > 0 ? c.rank : '–'}</span>
                  <span className="relative size-9 shrink-0 overflow-hidden rounded-lg">
                    <NomineePhoto contestant={c} sizes="36px" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
                  <span className="font-display text-lg tabular-nums">{formatNumber(c.total_votes)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel
        title="Oldest pending payments"
        actions={
          <Link href="/admin/payments?status=pending" className="inline-flex items-center gap-1 text-xs font-semibold text-gold-300 hover:underline">
            Review queue <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      >
        {pending.rows.length === 0 ? (
          <EmptyState title="All caught up">There are no payments waiting for review.</EmptyState>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {pending.rows.map((t) => (
              <li key={t.id}>
                <Link href={`/admin/payments/${t.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-white/[0.02]">
                  <span className="font-mono text-sm text-gold-200">{t.reference_code}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {t.voter_name} → <strong>{t.contestant?.name ?? '—'}</strong>
                  </span>
                  <span className="text-sm tabular-nums">{formatNumber(t.vote_quantity)} votes</span>
                  <span className="font-semibold tabular-nums">{formatNaira(t.amount)}</span>
                  <span className="text-xs text-smoke">{formatDateTime(t.submitted_at)}</span>
                  <StatusBadge status={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Recent transactions"
        actions={
          <Link href="/admin/payments?status=all" className="inline-flex items-center gap-1 text-xs font-semibold text-gold-300 hover:underline">
            All payments <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      >
        {recent.rows.length === 0 ? (
          <EmptyState title="No submissions yet">Payment submissions will appear here as voters send them.</EmptyState>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {recent.rows.map((t) => (
              <li key={t.id}>
                <Link href={`/admin/payments/${t.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-white/[0.02]">
                  <span className="font-mono text-sm text-gold-200">{t.reference_code}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {t.voter_name} → <strong>{t.contestant?.name ?? '—'}</strong>
                  </span>
                  <span className="text-xs text-smoke">{t.payment_bank_name}</span>
                  <span className="text-sm tabular-nums">{formatNumber(t.vote_quantity)} votes</span>
                  <span className="font-semibold tabular-nums">{formatNaira(t.amount)}</span>
                  <span className="text-xs text-smoke">{formatDateTime(t.submitted_at)}</span>
                  <StatusBadge status={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
