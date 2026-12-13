'use client'

import { Landmark, Pencil } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useActionState, useCallback, useState, useTransition } from 'react'
import { toast } from 'sonner'
import {
  assignPaymentAccount,
  deletePaymentAccount,
  savePaymentAccount,
  setDefaultPaymentAccount,
} from '@/app/admin/actions/accounts'
import { ActionButton, useActionToast } from '@/components/admin/client'
import { Button } from '@/components/ui/button'
import { Badge, Field, Input, Select, Textarea, Toggle } from '@/components/ui/primitives'
import type { ActionResult, PaymentAccount } from '@/lib/types'
import { submitWithoutReset } from '@/lib/submit-without-reset'

function AccountForm({ account, onDone }: { account?: PaymentAccount; onDone?: () => void }) {
  const router = useRouter()
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(savePaymentAccount, null)
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {}
  const [formKey, setFormKey] = useState(0)
  const success = useCallback(() => {
    router.refresh()
    if (account) onDone?.()
    else setFormKey((k) => k + 1)
  }, [account, onDone, router])
  useActionToast(state, success)
  const k = account?.id ?? 'new'

  return (
    <form key={formKey} action={action} onSubmit={submitWithoutReset(action)} className="space-y-4">
      {account && <input type="hidden" name="id" value={account.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Label" htmlFor={`label-${k}`} error={errors.label} hint="Internal name, e.g. “OPay – main”.">
          <Input id={`label-${k}`} name="label" required defaultValue={account?.label} />
        </Field>
        <Field label="Bank name" htmlFor={`bank-${k}`} error={errors.bankName}>
          <Input id={`bank-${k}`} name="bankName" required defaultValue={account?.bank_name} />
        </Field>
        <Field label="Account number" htmlFor={`num-${k}`} error={errors.accountNumber}>
          <Input id={`num-${k}`} name="accountNumber" required inputMode="numeric" maxLength={10} defaultValue={account?.account_number} className="font-mono tracking-wider" />
        </Field>
        <Field label="Account name" htmlFor={`name-${k}`} error={errors.accountName}>
          <Input id={`name-${k}`} name="accountName" required defaultValue={account?.account_name} />
        </Field>
      </div>
      <Field label="Notes" htmlFor={`notes-${k}`} optional error={errors.notes}>
        <Textarea id={`notes-${k}`} name="notes" maxLength={500} defaultValue={account?.notes ?? ''} className="min-h-16" />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Toggle
          name="isActive"
          label="Active"
          description={account?.is_default ? 'The default account must stay active.' : 'Inactive accounts are never shown to voters.'}
          defaultChecked={account?.is_active ?? true}
        />
        <div className="flex gap-2">
          {account && (
            <Button type="button" variant="ghost" size="sm" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="gold" size="sm" loading={pending}>
            {account ? 'Save account' : 'Add account'}
          </Button>
        </div>
      </div>
    </form>
  )
}

/** Nominees whose voters currently see each account (exclusive assignment or the default). */
export type AccountUsage = Record<string, { exclusive: string[]; viaDefault: string[] }>

export function AccountList({ accounts, usage }: { accounts: PaymentAccount[]; usage: AccountUsage }) {
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {accounts.map((a) => (
        <div
          key={a.id}
          className={`rounded-2xl border p-5 ${a.is_default ? 'border-gold-500/40 bg-gold-500/[0.05]' : 'border-white/[0.07] bg-ink-850/70'}`}
        >
          {editing === a.id ? (
            <AccountForm account={a} onDone={() => setEditing(null)} />
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl border border-gold-500/30 bg-gold-500/10">
                    <Landmark className="size-5 text-gold-300" aria-hidden />
                  </span>
                  <div>
                    <p className="font-semibold">{a.label}</p>
                    <p className="text-xs text-smoke">
                      {(usage[a.id]?.exclusive.length ?? 0) + (usage[a.id]?.viaDefault.length ?? 0)} active nominee(s) use this account
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {a.is_default && <Badge tone="gold">Default</Badge>}
                  {a.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-smoke">Bank</dt>
                  <dd className="font-semibold">{a.bank_name}</dd>
                </div>
                <div>
                  <dt className="text-smoke">Account number</dt>
                  <dd className="font-mono text-lg font-semibold tracking-wider text-gold-200">{a.account_number}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-smoke">Account name</dt>
                  <dd className="font-semibold">{a.account_name}</dd>
                </div>
                {a.notes && (
                  <div className="col-span-2">
                    <dt className="text-smoke">Notes</dt>
                    <dd className="text-mist">{a.notes}</dd>
                  </div>
                )}
                <div className="col-span-2">
                  <dt className="text-smoke">Used by</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {usage[a.id]?.exclusive.map((n) => (
                      <Badge key={`x-${n}`} tone="gold">
                        {n} · exclusive
                      </Badge>
                    ))}
                    {usage[a.id]?.viaDefault.map((n) => (
                      <Badge key={`d-${n}`}>{n}</Badge>
                    ))}
                    {!usage[a.id]?.exclusive.length && !usage[a.id]?.viaDefault.length && (
                      <span className="text-mist">No active nominee</span>
                    )}
                  </dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
                <Button type="button" variant="subtle" size="sm" onClick={() => setEditing(a.id)}>
                  <Pencil className="size-3.5" aria-hidden /> Edit
                </Button>
                {!a.is_default && a.is_active && (
                  <ActionButton
                    action={setDefaultPaymentAccount.bind(null, a.id)}
                    variant="outline"
                    confirm={{
                      title: `Make ${a.label} the default?`,
                      body: 'Every nominee without an exclusive account will immediately show this account to voters.',
                    }}
                    confirmLabel="Make default"
                  >
                    Make default
                  </ActionButton>
                )}
                {!a.is_default && (
                  <ActionButton
                    action={deletePaymentAccount.bind(null, a.id)}
                    variant="danger"
                    confirm={{ title: `Delete ${a.label}?`, tone: 'danger', body: 'Accounts used by nominees or past payments cannot be deleted.' }}
                    confirmLabel="Delete"
                  >
                    Delete
                  </ActionButton>
                )}
              </div>
            </>
          )}
        </div>
      ))}
      <div className="rounded-2xl border border-dashed border-white/15 p-5">
        <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em]">Add account</p>
        <AccountForm />
      </div>
    </div>
  )
}

export function AssignmentRow({
  contestantId,
  contestantName,
  current,
  accounts,
}: {
  contestantId: string
  contestantName: string
  current: string | null
  accounts: PaymentAccount[]
}) {
  const router = useRouter()
  const [value, setValue] = useState(current ?? 'default')
  const [pending, start] = useTransition()
  const dirty = value !== (current ?? 'default')
  const def = accounts.find((a) => a.is_default)

  return (
    <div className="flex items-center gap-2">
      <Select value={value} onChange={(e) => setValue(e.target.value)} className="h-10 min-w-64 text-sm" aria-label={`Payment account for ${contestantName}`}>
        <option value="default">Default{def ? ` — ${def.bank_name} ${def.account_number}` : ''}</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            Only {a.bank_name} {a.account_number}
            {a.is_active ? '' : ' (inactive)'}
          </option>
        ))}
      </Select>
      <Button
        type="button"
        size="sm"
        variant="gold"
        disabled={!dirty || pending}
        loading={pending}
        aria-label={`Save payment account for ${contestantName}`}
        onClick={() =>
          start(async () => {
            const r = await assignPaymentAccount(contestantId, value)
            if (r.ok) toast.success(r.message ?? 'Saved')
            else toast.error(r.error)
            router.refresh()
          })
        }
      >
        Save
      </Button>
    </div>
  )
}
