import { Download, Search } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { AdminPageHeader, EmptyState, Pagination, StatusBadge } from '@/components/admin/ui'
import { buttonClass } from '@/components/ui/button'
import { requireAdminPage } from '@/lib/auth'
import { cn } from '@/lib/cn'
import { getDashboardStats, listTransactions } from '@/lib/data/admin'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import type { TransactionStatus } from '@/lib/types'

export const metadata: Metadata = { title: 'Payments' }

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string; contestant?: string }> }
const TABS: { id: TransactionStatus | 'all'; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
]
const PAGE_SIZE = 25

export default async function PaymentsPage({ searchParams }: Props) {
  await requireAdminPage()
  const sp = await searchParams
  const status = (TABS.find((t) => t.id === sp.status)?.id ?? 'pending') as TransactionStatus | 'all'
  const q = (sp.q ?? '').slice(0, 80)
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1)
  const contestant = sp.contestant && /^[0-9a-f-]{36}$/i.test(sp.contestant) ? sp.contestant : undefined
  const [{ rows, total }, stats] = await Promise.all([
    listTransactions({ status, q, page, pageSize: PAGE_SIZE, contestantId: contestant }),
    getDashboardStats(),
  ])
  const counts: Record<string, number> = {
    pending: stats.pending_count,
    approved: stats.approved_count,
    rejected: stats.rejected_count,
    all: stats.submissions_total,
  }
  const href = (params: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams()
    const merged = { status, q, contestant, ...params }
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== '' && !(k === 'page' && String(v) === '1')) u.set(k, String(v))
    return `/admin/payments?${u.toString()}`
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Payments"
        description="Check each receipt against the bank statement for the account it was paid into, then approve or reject. Only approval adds votes."
        actions={
          <a href={`/api/admin/export?type=transactions&status=${status}`} className={buttonClass('subtle', 'sm')}>
            <Download className="size-4" aria-hidden /> Export CSV
          </a>
        }
      />

      {contestant && (
        <p className="text-sm text-mist">
          Showing payments for {rows[0]?.contestant?.name ?? 'one nominee'} ·{' '}
          <Link href={`/admin/payments?status=${status}`} className="font-semibold text-gold-300 hover:underline">
            Show all nominees
          </Link>
        </p>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Payment status">
          {TABS.map((t) => (
            <Link
              key={t.id}
              href={href({ status: t.id, page: 1 })}
              role="tab"
              aria-selected={status === t.id}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                status === t.id ? 'border-gold-400 bg-gold-500/15 text-gold-100' : 'border-white/10 text-ivory/70 hover:border-gold-500/40',
              )}
            >
              {t.label}
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.7rem] tabular-nums">{formatNumber(counts[t.id] ?? 0)}</span>
            </Link>
          ))}
        </div>
        <form method="get" className="relative w-full lg:w-80" role="search">
          <input type="hidden" name="status" value={status} />
          {contestant && <input type="hidden" name="contestant" value={contestant} />}
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-smoke" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder="Reference, bank ref, name or e-mail"
            aria-label="Search payments"
            className="h-11 w-full rounded-full border border-white/10 bg-ink-950/70 pl-11 pr-4 text-sm text-ivory placeholder:text-smoke focus:border-gold-500/60 focus:outline-none"
          />
        </form>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={q ? 'No matches' : status === 'pending' ? 'Queue is empty' : 'No payments'}>
          {q ? 'Try a different search.' : status === 'pending' ? 'New submissions will appear here.' : null}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07]">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-white/[0.03] text-[0.68rem] uppercase tracking-[0.18em] text-smoke">
              <tr>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Voter</th>
                <th className="px-4 py-3 font-semibold">Nominee</th>
                <th className="px-4 py-3 text-right font-semibold">Votes</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Paid to</th>
                <th className="px-4 py-3 font-semibold">Submitted</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="sticky right-0 bg-ink-900 px-4 py-3">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <Link href={`/admin/payments/${t.id}`} className="font-mono text-gold-200 hover:underline">
                      {t.reference_code}
                    </Link>
                    {t.bank_reference && <p className="font-mono text-xs text-smoke">{t.bank_reference}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{t.voter_name}</p>
                    <p className="text-xs text-smoke">{t.voter_phone ?? t.voter_email ?? ''}</p>
                  </td>
                  <td className="px-4 py-3">{t.contestant?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(t.vote_quantity)}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatNaira(t.amount)}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-ivory/85">{t.payment_bank_name}</p>
                    <p className="text-smoke">{t.payment_account_number}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-mist">{formatDateTime(t.submitted_at)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="sticky right-0 bg-ink-900/95 px-4 py-3 text-right shadow-[-12px_0_16px_-12px_rgb(0_0_0/0.8)]">
                    <Link href={`/admin/payments/${t.id}`} className={buttonClass(t.status === 'pending' ? 'gold' : 'subtle', 'sm')}>
                      {t.status === 'pending' ? 'Review' : 'View'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => href({ page: p })} />
    </div>
  )
}
