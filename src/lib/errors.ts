/** Map database error codes (raised in SQL functions) to friendly messages. */
const MESSAGES: Record<string, string> = {
  VOTING_CLOSED: 'Voting is currently closed. New payments cannot be submitted.',
  INVALID_QUANTITY: 'Please choose a valid number of votes.',
  CONTESTANT_NOT_FOUND: 'This nominee is not available for voting.',
  NO_PAYMENT_ACCOUNT:
    'Payment details for this nominee are temporarily unavailable. Please contact the organisers before paying.',
  AMOUNT_MISMATCH:
    'The amount transferred must equal the number of votes × the vote price. Check the amount on your receipt and try again.',
  INVALID_BANK_REFERENCE: 'Enter the transaction reference or session ID exactly as it appears on your receipt.',
  DUPLICATE_BANK_REFERENCE:
    'This bank transaction reference has already been submitted. Each transfer can only be used once.',
  DUPLICATE_REFERENCE: 'This payment reference was already used. Please start a new vote to get a fresh reference.',
  RATE_LIMITED: 'Too many submissions in a short time. Please wait a few minutes and try again.',
  NOT_AUTHORIZED: 'You do not have permission to do that.',
  RESULTS_PUBLISHED: 'Final results have been published. Unpublish results before reviewing more payments.',
  TRANSACTION_NOT_FOUND: 'Payment submission not found.',
  ALREADY_REVIEWED: 'This payment has already been reviewed. Refresh to see its current status.',
  SELF_APPROVAL_NOT_ALLOWED: 'You cannot approve a payment submitted with your own e-mail address.',
  AMOUNT_INVALID: 'This submission has an inconsistent amount and cannot be approved.',
  REASON_REQUIRED: 'Please give a reason for rejecting this payment.',
  ACCOUNT_NOT_FOUND_OR_INACTIVE: 'Only an active account can be made the default.',
  CANNOT_DELETE_DEFAULT_ACCOUNT: 'The default account cannot be deleted. Make another account the default first.',
  ONLY_SUPER_ADMIN_CAN_ASSIGN_ACCOUNTS: 'Only a super admin can change which bank account a nominee uses.',
  VOTE_COUNT_LOCKED: 'Vote totals can only change through payment approval.',
  LAST_SUPER_ADMIN: 'At least one active super admin must remain.',
}

export function friendlyDbError(error: { message?: string; code?: string; details?: string } | null | undefined): string {
  if (!error) return 'Something went wrong. Please try again.'
  const msg = error.message ?? ''
  for (const key of Object.keys(MESSAGES)) {
    if (msg.includes(key)) return MESSAGES[key]!
  }
  if (error.code === '23505') {
    if (msg.includes('slug')) return 'That URL slug is already used. Choose a different one.'
    if (msg.includes('name')) return 'That name is already used.'
    if (msg.includes('bank_number')) return 'That bank account already exists.'
    return 'A record with the same value already exists.'
  }
  if (error.code === '23503') {
    return 'This record is still referenced elsewhere (for example by payment submissions) and cannot be deleted. Deactivate it instead.'
  }
  if (error.code === '23514') {
    if (msg.includes('default_account_must_be_active')) return 'The default account must stay active.'
    return 'Some values are not allowed. Please check the form.'
  }
  if (error.code === '42501' || msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'You do not have permission to do that.'
  }
  return 'Something went wrong. Please try again.'
}

/** The SQL error code raised by our functions (e.g. 'DUPLICATE_BANK_REFERENCE'), if any. */
export function dbErrorCode(error: { message?: string } | null | undefined): string | null {
  const msg = error?.message ?? ''
  return Object.keys(MESSAGES).find((key) => msg.includes(key)) ?? null
}
