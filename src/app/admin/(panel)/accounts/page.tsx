import type { Metadata } from 'next'
import { AccountList, AssignmentRow, type AccountUsage } from '@/components/admin/account-manager'
import { AdminPageHeader, Panel, SuperAdminOnly } from '@/components/admin/ui'
import { Alert, Badge } from '@/components/ui/primitives'
import { requireAdminPage } from '@/lib/auth'
import { listAdminContestants, listPaymentAccounts } from '@/lib/data/admin'

export const metadata: Metadata = { title: 'Bank accounts' }

export default async function AccountsPage() {
  const admin = await requireAdminPage()
  if (admin.role !== 'super_admin') {
    return (
      <div className="space-y-6">
        <AdminPageHeader title="Bank accounts" />
        <SuperAdminOnly>Bank account management is restricted to super admins.</SuperAdminOnly>
      </div>
    )
  }
  const [accounts, contestants] = await Promise.all([listPaymentAccounts(), listAdminContestants()])
  const byId = new Map(accounts.map((a) => [a.id, a]))
  const defaultAccount = accounts.find((a) => a.is_default) ?? null
  const usage: AccountUsage = Object.fromEntries(accounts.map((a) => [a.id, { exclusive: [], viaDefault: [] }]))
  for (const c of contestants) {
    if (!c.is_active) continue
    if (c.payment_account_id) usage[c.payment_account_id]?.exclusive.push(c.name)
    else if (defaultAccount) usage[defaultAccount.id]?.viaDefault.push(c.name)
  }

  const problems = contestants.filter((c) => {
    if (!c.is_active) return false
    const acc = c.payment_account_id ? byId.get(c.payment_account_id) : defaultAccount
    return !acc || !acc.is_active
  })

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Bank accounts"
        description="Voters see exactly one account per nominee: their exclusive account if assigned, otherwise the default. An exclusive assignment never falls back to the default."
      />

      {problems.length > 0 && (
        <Alert tone="red" title="Some nominees cannot receive votes">
          {problems.map((p) => p.name).join(', ')} {problems.length === 1 ? 'has' : 'have'} no active payment account, so their
          voting page shows “payment details unavailable”.
        </Alert>
      )}

      <AccountList accounts={accounts} usage={usage} />

      <Panel title="Account assignment by nominee">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-[0.68rem] uppercase tracking-[0.18em] text-smoke">
              <tr>
                <th className="py-2 pr-4 font-semibold">Nominee</th>
                <th className="py-2 pr-4 font-semibold">Voters currently see</th>
                <th className="py-2 font-semibold">Assignment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {contestants.map((c) => {
                const acc = c.payment_account_id ? byId.get(c.payment_account_id) : defaultAccount
                return (
                  <tr key={c.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold">{c.name}</p>
                      {!c.is_active && <Badge>Hidden</Badge>}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {acc && acc.is_active ? (
                        <>
                          <p className="font-semibold text-ivory/85">
                            {acc.bank_name} · {acc.account_number}
                          </p>
                          <p className="text-smoke">
                            {acc.account_name} · {c.payment_account_id ? 'exclusive' : 'default'}
                          </p>
                        </>
                      ) : (
                        <span className="font-semibold text-ember-300">Unavailable</span>
                      )}
                    </td>
                    <td className="py-3">
                      <AssignmentRow contestantId={c.id} contestantName={c.name} current={c.payment_account_id} accounts={accounts} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
