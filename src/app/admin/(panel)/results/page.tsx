import { Download } from 'lucide-react'
import type { Metadata } from 'next'
import { AdminPageHeader, Panel, StatCard, SuperAdminOnly } from '@/components/admin/ui'
import { PublishResultsButton, VotingScheduleForm } from '@/components/admin/voting-controls'
import { NomineePhoto } from '@/components/site/nominee-card'
import { buttonClass } from '@/components/ui/button'
import { Alert, Badge } from '@/components/ui/primitives'
import { requireAdminPage } from '@/lib/auth'
import { getAdminSettings, getDashboardStats, listAdminContestants } from '@/lib/data/admin'
import { formatDateTime, formatNaira, formatNumber, getVotingPhase, rankContestants, toLagosInputValue } from '@/lib/format'
import type { AdminContestant } from '@/lib/types'

export const metadata: Metadata = { title: 'Results' }

function RankTable({ rows }: { rows: (AdminContestant & { rank: number })[] }) {
  const total = rows.reduce((s, c) => s + c.total_votes, 0)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="text-[0.68rem] uppercase tracking-[0.18em] text-smoke">
          <tr>
            <th className="w-14 py-2 font-semibold">Rank</th>
            <th className="py-2 font-semibold">Nominee</th>
            <th className="py-2 text-right font-semibold">Votes</th>
            <th className="py-2 text-right font-semibold">Share</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="py-3 font-display text-2xl text-gold-400">{c.total_votes > 0 ? c.rank : '–'}</td>
              <td className="py-3">
                <span className="flex items-center gap-3">
                  <span className="relative size-9 shrink-0 overflow-hidden rounded-lg">
                    <NomineePhoto contestant={c} sizes="36px" />
                  </span>
                  <span className="font-semibold">{c.name}</span>
                </span>
              </td>
              <td className="py-3 text-right font-display text-xl tabular-nums">{formatNumber(c.total_votes)}</td>
              <td className="py-3 text-right tabular-nums text-mist">{total > 0 ? ((c.total_votes / total) * 100).toFixed(1) : '0.0'}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function ResultsPage() {
  const admin = await requireAdminPage()
  const isSuper = admin.role === 'super_admin'
  const [settings, contestants, stats] = await Promise.all([getAdminSettings(), listAdminContestants(), getDashboardStats()])
  const active = contestants.filter((c) => c.is_active)
  const phase = getVotingPhase(settings)
  const overall = rankContestants(active)
  const groups = new Map<string, { name: string; rows: AdminContestant[] }>()
  for (const c of active) {
    const key = c.category?.id ?? 'none'
    const g = groups.get(key) ?? { name: c.category?.name ?? 'Uncategorised', rows: [] }
    g.rows.push(c)
    groups.set(key, g)
  }

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Results"
        description="Rankings use approved votes only. Close voting and publish the official results when every payment has been reviewed."
        actions={
          <>
            <a href="/api/admin/export?type=leaderboard" className={buttonClass('subtle', 'sm')}>
              <Download className="size-4" aria-hidden /> Leaderboard CSV
            </a>
            <a href="/api/admin/export?type=transactions&status=approved" className={buttonClass('subtle', 'sm')}>
              <Download className="size-4" aria-hidden /> Approved payments CSV
            </a>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Voting status"
          value={phase === 'open' ? 'Open' : phase === 'not_started' ? (settings.voting_open ? 'Scheduled' : 'Not open yet') : phase === 'results' ? 'Final' : 'Closed'}
          tone={phase === 'open' ? 'green' : phase === 'results' ? 'gold' : 'default'}
          hint={settings.voting_closes_at ? `Closes ${formatDateTime(settings.voting_closes_at)}` : 'No closing time set'}
        />
        <StatCard label="Approved votes" value={formatNumber(stats.total_approved_votes)} tone="gold" />
        <StatCard label="Verified revenue" value={formatNaira(stats.verified_amount)} />
        <StatCard label="Still pending" value={formatNumber(stats.pending_count)} tone={stats.pending_count ? 'amber' : 'default'} href="/admin/payments?status=pending" />
      </div>

      {!stats.ledger_consistent && (
        <Alert tone="red" title="Ledger mismatch">
          Nominee totals do not match the approved-votes ledger. Do not publish until this is resolved.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Voting window">
          {isSuper ? (
            <VotingScheduleForm
              votingOpen={settings.voting_open}
              startsAt={toLagosInputValue(settings.voting_starts_at)}
              closesAt={toLagosInputValue(settings.voting_closes_at)}
              disabled={settings.results_published}
            />
          ) : (
            <SuperAdminOnly>Only a super admin can open or close voting.</SuperAdminOnly>
          )}
          {settings.results_published && isSuper && (
            <p className="mt-4 text-xs text-smoke">Unpublish results to change the voting window.</p>
          )}
        </Panel>
        <Panel title="Final results">
          <div className="space-y-4">
            <p className="text-sm text-mist">
              {settings.results_published ? (
                <>
                  <Badge tone="gold">Published</Badge>{' '}
                  <span className="ml-1">on {formatDateTime(settings.results_published_at)}. The public leaderboard shows winners.</span>
                </>
              ) : (
                'Not published. The public leaderboard is labelled as live rankings.'
              )}
            </p>
            {isSuper ? (
              <PublishResultsButton published={settings.results_published} pendingCount={stats.pending_count} />
            ) : (
              <SuperAdminOnly>Only a super admin can publish results.</SuperAdminOnly>
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Overall ranking">
        <RankTable rows={overall} />
      </Panel>
      {groups.size > 1 &&
        [...groups.values()].map((g) => (
          <Panel key={g.name} title={g.name}>
            <RankTable rows={rankContestants(g.rows)} />
          </Panel>
        ))}
    </div>
  )
}
