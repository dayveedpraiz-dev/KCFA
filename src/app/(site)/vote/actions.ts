'use server'

import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import { headers } from 'next/headers'
import { createPublicClient } from '@/lib/supabase/server'
import { createServiceClient, isServiceRoleConfigured } from '@/lib/supabase/service'
import { isSupabaseConfigured } from '@/lib/env'
import { dbErrorCode, friendlyDbError } from '@/lib/errors'
import { readUpload } from '@/lib/files'
import { getVotingPhase } from '@/lib/format'
import { RECEIPT_RULES } from '@/lib/site'
import type { CompetitionSettings } from '@/lib/types'
import { fieldErrors, statusLookupSchema, voteSubmissionSchema } from '@/lib/validation'
import type { SubmitVoteState, TrackState } from '@/lib/vote-types'

// 32 unambiguous characters (no I, O, 0, 1). 256 is a multiple of 32, so
// mapping random bytes with % keeps every character equally likely.
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** A fresh, unguessable payment reference such as KCFA-7XK2M9QD. */
export async function createPaymentReference(): Promise<string> {
  let code = ''
  for (const byte of randomBytes(8)) code += REF_ALPHABET[byte % REF_ALPHABET.length]
  return `KCFA-${code}`
}

function field(formData: FormData, name: string): string | undefined {
  const v = formData.get(name)
  return typeof v === 'string' ? v : undefined
}

/**
 * Key for hashing voter IPs. IP_HASH_SALT is used when it is set (32+
 * characters); otherwise the key is derived from the server-only secret key,
 * which is just as private, so the setting is optional. The public default
 * is only reachable without a secret key, when votes cannot be submitted.
 */
function ipHashKey(): string {
  const salt = (process.env.IP_HASH_SALT ?? '').trim()
  if (salt.length >= 32) return salt
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (secret) return createHmac('sha256', secret).update('kcfa-ip-hash-v1').digest('hex')
  return 'kcfa-2026'
}

function clientFingerprint(h: Headers): { ipHash: string | null; userAgent: string | null } {
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || ''
  const salt = ipHashKey()
  return {
    ipHash: ip ? createHash('sha256').update(`${salt}:${ip}`).digest('hex') : null,
    userAgent: h.get('user-agent')?.slice(0, 400) ?? null,
  }
}

const FIELD_FOR_CODE: Record<string, string> = {
  DUPLICATE_BANK_REFERENCE: 'bankReference',
  INVALID_BANK_REFERENCE: 'bankReference',
  INVALID_QUANTITY: 'quantity',
  AMOUNT_MISMATCH: 'amountTransferred',
}

/**
 * Records a vote payment for manual verification. This NEVER adds votes:
 * the transaction is stored as `pending` and only an administrator's
 * approval (admin_approve_transaction) credits the nominee.
 *
 * Every value from the browser is re-validated here and again inside the
 * database function: the price comes from the database, the amount must
 * equal quantity × price, the bank account is resolved server-side, and the
 * receipt is identified by its file signature rather than its name.
 */
export async function submitVote(_prev: SubmitVoteState, formData: FormData): Promise<SubmitVoteState> {
  if (!isServiceRoleConfigured()) {
    return {
      status: 'error',
      error: 'Online voting is not available yet because the platform is not connected to its database.',
    }
  }

  // Honeypot: real visitors never see or fill this field.
  if ((field(formData, 'company') ?? '').trim() !== '') {
    return { status: 'error', error: 'Your submission could not be processed. Please try again.' }
  }

  const parsed = voteSubmissionSchema.safeParse({
    contestantId: field(formData, 'contestantId'),
    quantity: field(formData, 'quantity'),
    amountTransferred: field(formData, 'amountTransferred'),
    referenceCode: field(formData, 'referenceCode'),
    voterName: field(formData, 'voterName'),
    voterEmail: field(formData, 'voterEmail'),
    voterPhone: field(formData, 'voterPhone'),
    senderAccountName: field(formData, 'senderAccountName'),
    bankReference: field(formData, 'bankReference'),
    agree: field(formData, 'agree'),
  })
  if (!parsed.success) {
    return { status: 'error', error: 'Please correct the highlighted fields.', fieldErrors: fieldErrors(parsed.error) }
  }
  const input = parsed.data

  const receipt = await readUpload(formData.get('receipt'), {
    maxBytes: RECEIPT_RULES.maxBytes,
    allowed: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    label: 'payment receipt',
  })
  if (!receipt.ok) {
    return { status: 'error', error: receipt.error, fieldErrors: { receipt: receipt.error } }
  }

  const supabase = createServiceClient()

  // Cheap checks before storing a file (the database repeats all of them).
  const { data: settingsRow, error: settingsError } = await supabase
    .from('competition_settings')
    .select('*')
    .eq('id', 1)
    .single()
  if (settingsError || !settingsRow) {
    return { status: 'error', error: 'We could not reach the voting service. Please try again in a moment.' }
  }
  const settings = settingsRow as CompetitionSettings
  if (getVotingPhase(settings) !== 'open') {
    return { status: 'error', code: 'VOTING_CLOSED', error: friendlyDbError({ message: 'VOTING_CLOSED' }) }
  }
  if (input.quantity < settings.min_votes || input.quantity > settings.max_votes_per_transaction) {
    const msg = `Choose between ${settings.min_votes} and ${settings.max_votes_per_transaction.toLocaleString('en-NG')} votes per payment.`
    return { status: 'error', error: msg, fieldErrors: { quantity: msg } }
  }
  // The amount is always computed here from the database price. The voter's
  // figure is only accepted when it matches exactly.
  const amountDue = input.quantity * settings.vote_price
  if (input.amountTransferred !== amountDue) {
    const msg = `For ${input.quantity.toLocaleString('en-NG')} vote${input.quantity === 1 ? '' : 's'} the amount must be exactly ₦${amountDue.toLocaleString('en-NG')} (₦${settings.vote_price.toLocaleString('en-NG')} per vote). If you transferred a different amount, contact the organisers instead of submitting.`
    return { status: 'error', code: 'AMOUNT_MISMATCH', error: msg, fieldErrors: { amountTransferred: msg } }
  }

  // Store the receipt privately. Only admins can view it (signed URLs).
  const path = `${input.contestantId}/${input.referenceCode}-${randomUUID().slice(0, 8)}.${receipt.type.ext}`
  const { error: uploadError } = await supabase.storage.from('receipts').upload(path, receipt.bytes, {
    contentType: receipt.type.mime,
    upsert: false,
  })
  if (uploadError) {
    console.error('[submitVote] receipt upload failed', uploadError.message)
    return { status: 'error', error: 'We could not upload your receipt. Please try again.' }
  }

  const { ipHash, userAgent } = clientFingerprint(await headers())
  const { data, error } = await supabase.rpc('submit_vote_transaction', {
    p_reference_code: input.referenceCode,
    p_contestant_id: input.contestantId,
    p_vote_quantity: input.quantity,
    p_expected_amount: amountDue,
    p_voter_name: input.voterName,
    p_voter_email: input.voterEmail,
    p_voter_phone: input.voterPhone ?? null,
    p_sender_account_name: input.senderAccountName ?? null,
    p_bank_reference: input.bankReference,
    p_receipt_path: path,
    p_receipt_mime_type: receipt.type.mime,
    p_receipt_size_bytes: receipt.size,
    p_ip_hash: ipHash,
    p_user_agent: userAgent,
  })

  if (error) {
    await supabase.storage.from('receipts').remove([path])
    const code = dbErrorCode(error)
    const message = friendlyDbError(error)
    if (!code) console.error('[submitVote] database error', error.message)
    const fieldName = code ? FIELD_FOR_CODE[code] : undefined
    return { status: 'error', code, error: message, fieldErrors: fieldName ? { [fieldName]: message } : undefined }
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { reference_code: string; amount: number | string; submitted_at: string }
    | undefined
  const { data: contestant } = await supabase.from('contestants').select('name').eq('id', input.contestantId).single()

  return {
    status: 'success',
    vote: {
      referenceCode: row?.reference_code ?? input.referenceCode,
      contestantName: (contestant?.name as string | undefined) ?? 'your nominee',
      votes: input.quantity,
      amount: Number(row?.amount ?? amountDue),
      submittedAt: row?.submitted_at ?? new Date().toISOString(),
    },
  }
}

/** Public status lookup: needs both the reference code and the voter's e-mail. */
export async function trackVote(_prev: TrackState, formData: FormData): Promise<TrackState> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', error: 'Vote tracking is not available yet because the platform is not connected.' }
  }
  const parsed = statusLookupSchema.safeParse({
    referenceCode: field(formData, 'referenceCode'),
    email: field(formData, 'email'),
  })
  if (!parsed.success) {
    return { status: 'error', error: 'Please check the details you entered.', fieldErrors: fieldErrors(parsed.error) }
  }
  const { data, error } = await createPublicClient().rpc('check_vote_status', {
    p_reference_code: parsed.data.referenceCode,
    p_email: parsed.data.email,
  })
  if (error) return { status: 'error', error: friendlyDbError(error) }
  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        reference_code: string
        status: 'pending' | 'approved' | 'rejected'
        contestant_name: string
        vote_quantity: number
        amount: number | string
        submitted_at: string
        reviewed_at: string | null
        rejection_reason: string | null
      }
    | undefined
  if (!row) return { status: 'not_found' }
  return {
    status: 'found',
    result: {
      referenceCode: row.reference_code,
      status: row.status,
      contestantName: row.contestant_name,
      votes: row.vote_quantity,
      amount: Number(row.amount),
      submittedAt: row.submitted_at,
      reviewedAt: row.reviewed_at,
      rejectionReason: row.rejection_reason,
    },
  }
}
