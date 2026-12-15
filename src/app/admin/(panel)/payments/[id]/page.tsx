import { ArrowLeft, ExternalLink, FileText, TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ReviewPanel } from '@/components/admin/review-panel'
import { Panel, StatusBadge } from '@/components/admin/ui'
import { Alert } from '@/components/ui/primitives'
import { requireAdminPage } from '@/lib/auth'
import { findSameBankReference, getAdminSettings, getReceiptUrl, getReviewerNames, getTransaction } from '@/lib/data/admin'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'

export const metadata: Metadata = { title: 'Review payment' }

type Props = { params: Promise<{ id: string }> }

function Row({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5">
      <dt className="text-sm text-smoke">{label}</dt>
      <dd className={`col-span-2 break-words text-sm font-semibold text-ivory ${mono ? 'font-mono' : ''}`}>{children}</dd>
    </div>
  )
}

export default async function PaymentDetailPage({ params }: Props) {
  const admin = await requireAdminPage()
  const { id } = await params
  const tx = await getTransaction(id)
  if (!tx) notFound()

  const [receiptUrl, duplicates, settings, reviewers] = await Promise.all([
    getReceiptUrl(tx.receipt_path),
    findSameBankReference(tx),
    getAdminSettings(),
    getReviewerNames(tx.reviewed_by ? [tx.reviewed_by] : []),
  ])
  const isPdf = tx.receipt_mime_type === 'application/pdf'
  const amountOk = tx.amount === tx.vote_quantity * tx.unit_price
  const liveDuplicates = duplicates.filter((d) => d.status !== 'rejected')
  const accountLabel = `${tx.payment_bank_name} ${tx.payment_account_number} (${tx.payment_account_name})`

  let approveBlocked: string | null = null
  if (settings.results_published) approveBlocked = 'Final results are published. Unpublish them on the Results page before approving more payments.'
  else if (tx.voter_email && tx.voter_email.toLowerCase() === admin.email.toLowerCase())
    approveBlocked = 'This payment was submitted with your own e-mail address. Another administrator must review it.'
  else if (liveDuplicates.some((d) => d.status === 'approved'))
    approveBlocked = 'Another payment with this bank reference is already approved. This one should be rejected as a duplicate.'

  return (
    <div className="space-y-6">
      <Link href="/admin/payments" className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-gold-200">
        <ArrowLeft className="size-4" aria-hidden /> Payments
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-mono text-3xl font-bold text-gold-200 sm:text-4xl">{tx.reference_code}</h1>
        <StatusBadge status={tx.status} />
      </div>

      {liveDuplicates.length > 0 && (
        <Alert tone="red" title="Bank reference used more than once">
          <ul className="mt-1 space-y-1">
            {duplicates.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/payments/${d.id}`} className="font-mono underline">
                  {d.reference_code}
                </Link>{' '}
                · {d.status} · {d.voter_name} · {formatNaira(d.amount)}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {!amountOk && (
        <Alert tone="red" title="Amount inconsistency">
          The stored amount does not equal votes × price. Do not approve.
        </Alert>
      )}

      <div className="grid gap-6 grid-cols-1 xl:grid-cols-12">
        <Panel
          title="Receipt"
          className="xl:col-span-7"
          actions={
            receiptUrl ? (
              <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-gold-300 hover:underline">
                Open full size <ExternalLink className="size-3.5" aria-hidden />
              </a>
            ) : null
          }
        >
          {!receiptUrl ? (
            <Alert tone="red">The receipt file could not be loaded. It may have been removed from storage.</Alert>
          ) : isPdf ? (
            <div className="space-y-3">
              <iframe src={receiptUrl} title="Receipt PDF" className="h-[70vh] w-full rounded-xl border border-white/10 bg-white" />
              <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-gold-300">
                <FileText className="size-4" aria-hidden /> Open PDF
              </a>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
            <img src={receiptUrl} alt={`Receipt for ${tx.reference_code}`} className="mx-auto max-h-[75vh] w-auto rounded-xl border border-white/10" />
          )}
          <p className="mt-3 text-xs text-smoke">
            {tx.receipt_mime_type} · {(tx.receipt_size_bytes / 1024).toFixed(0)} KB · link expires in 10 minutes
          </p>
        </Panel>

        <div className="space-y-6 xl:col-span-5">
          <Panel title="Payment">
            <dl className="divide-y divide-white/[0.05]">
              <Row label="Nominee">
                {tx.contestant ? (
                  <Link href={`/admin/contestants/${tx.contestant.id}`} className="hover:underline">
                    {tx.contestant.name}
                  </Link>
                ) : (
                  '—'
                )}
              </Row>
              <Row label="Votes">{formatNumber(tx.vote_quantity)}</Row>
              <Row label="Price">{formatNaira(tx.unit_price)} per vote</Row>
              <Row label="Amount">
                <span className="text-lg text-gold-200">{formatNaira(tx.amount)}</span>
              </Row>
              <Row label="Must arrive in">
                {tx.payment_bank_name}
                <br />
                <span className="font-mono">{tx.payment_account_number}</span>
                <br />
                {tx.payment_account_name}
              </Row>
              <Row label="Bank ref / session" mono>
                {tx.bank_reference ?? 'Not given: check the receipt'}
              </Row>
              <Row label="Submitted">{formatDateTime(tx.submitted_at)}</Row>
            </dl>
          </Panel>

          <Panel title="Voter">
            <dl className="divide-y divide-white/[0.05]">
              <Row label="Paying account name">{tx.voter_name}</Row>
              {tx.sender_account_name && tx.sender_account_name !== tx.voter_name && (
                <Row label="Sender account">{tx.sender_account_name}</Row>
              )}
              <Row label="Phone">{tx.voter_phone ?? '—'}</Row>
              {tx.voter_email && <Row label="E-mail">{tx.voter_email}</Row>}
              <Row label="Device">
                <span className="text-xs font-normal text-mist">{tx.user_agent ?? '—'}</span>
              </Row>
              <Row label="IP hash" mono>
                <span className="text-xs">{tx.ip_hash ? `${tx.ip_hash.slice(0, 16)}…` : '—'}</span>
              </Row>
            </dl>
          </Panel>

          <Panel title="Decision">
            {tx.status === 'pending' ? (
              <ReviewPanel
                transactionId={tx.id}
                contestantName={tx.contestant?.name ?? 'this nominee'}
                votes={tx.vote_quantity}
                amount={tx.amount}
                accountLabel={accountLabel}
                approveBlocked={approveBlocked ?? (amountOk ? null : 'Amount inconsistency — cannot approve.')}
              />
            ) : (
              <dl className="divide-y divide-white/[0.05]">
                <Row label="Status">
                  <StatusBadge status={tx.status} />
                </Row>
                <Row label="Reviewed">{formatDateTime(tx.reviewed_at)}</Row>
                <Row label="By">{(tx.reviewed_by && reviewers.get(tx.reviewed_by)) || '—'}</Row>
                <Row label={tx.status === 'rejected' ? 'Reason' : 'Note'}>{tx.review_note ?? '—'}</Row>
              </dl>
            )}
            {tx.status === 'pending' && (
              <p className="mt-4 flex gap-2 text-xs text-smoke">
                <TriangleAlert className="size-4 shrink-0 text-amber-300" aria-hidden />
                Check the bank app for the receiving account: amount, date, and sender name should match this submission.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
