import { z } from 'zod'

export const REFERENCE_CODE_PATTERN = /^KCFA-[A-Z0-9]{8}$/

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`)

const optionalTrimmed = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional()
    .transform((v) => (v ? v : undefined))

export const voteSubmissionSchema = z.object({
  contestantId: z.uuid('Invalid nominee'),
  quantity: z.coerce.number().int('Votes must be a whole number').positive('Choose at least 1 vote'),
  /** What the voter says they transferred. Must equal quantity × price (checked on the server). */
  amountTransferred: z.preprocess(
    (v) => (typeof v === 'string' ? v.replace(/[₦,\s]/g, '').replace(/\.0+$/, '') : v),
    z
      .string({ error: 'Enter the amount you transferred' })
      .regex(/^[0-9]{1,9}$/, 'Enter the amount in whole Naira, e.g. 1000')
      .transform(Number)
      .refine((n) => n > 0, 'Enter the amount you transferred'),
  ),
  referenceCode: z.string().trim().toUpperCase().regex(REFERENCE_CODE_PATTERN, 'Invalid payment reference'),
  /** The name on the account the money was sent from (matches the bank alert). */
  voterName: trimmed(2, 100, 'Name on the paying account'),
  voterPhone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .refine((v) => !v || /^\+?[0-9 ()-]{7,20}$/.test(v), 'Enter a valid phone number')
    .transform((v) => (v ? v : undefined)),
  senderAccountName: optionalTrimmed(100, 'Sender account name'),
  /** Optional: when given it must be usable, and it blocks a second live submission. */
  bankReference: z
    .string()
    .trim()
    .max(64, 'Transaction reference is too long')
    .optional()
    .refine((v) => !v || (v.replace(/[^A-Za-z0-9]/g, '').length >= 4 && /^[A-Za-z0-9][A-Za-z0-9 \-/_.]*$/.test(v)), 'Use only letters, numbers, spaces and - / _ .')
    .transform((v) => (v ? v : undefined)),
  agree: z.literal('on', { error: 'Please confirm the declaration to continue' }),
})

export type VoteSubmissionInput = z.infer<typeof voteSubmissionSchema>

export const statusLookupSchema = z.object({
  referenceCode: z.string().trim().toUpperCase().regex(REFERENCE_CODE_PATTERN, 'Enter a reference like KCFA-AB12CD34'),
})

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug is required')
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes')

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .optional()
  .refine((v) => !v || /^https?:\/\/[^\s]+$/i.test(v), 'Enter a full URL starting with https://')
  .transform((v) => (v ? v : null))

export const contestantSchema = z.object({
  name: trimmed(2, 120, 'Name'),
  slug,
  realName: optionalTrimmed(120, 'Full name').transform((v) => v ?? null),
  categoryId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  shortDescription: optionalTrimmed(220, 'Short description').transform((v) => v ?? null),
  bio: optionalTrimmed(5000, 'Biography').transform((v) => v ?? null),
  socialUrl: optionalUrl,
  sortOrder: z.coerce.number().int().min(0).max(100000).default(0),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  paymentAccountId: z
    .string()
    .optional()
    .transform((v) => (v && v !== 'default' ? v : null))
    .pipe(z.uuid().nullable()),
})

export const categorySchema = z.object({
  name: trimmed(2, 80, 'Category name'),
  slug,
  description: optionalTrimmed(500, 'Description').transform((v) => v ?? null),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  isActive: z.boolean(),
})

export const paymentAccountSchema = z.object({
  label: trimmed(2, 60, 'Label'),
  bankName: trimmed(2, 60, 'Bank name'),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{10}$/, 'Account number must be exactly 10 digits'),
  accountName: trimmed(2, 100, 'Account name'),
  notes: optionalTrimmed(500, 'Notes').transform((v) => v ?? null),
  isActive: z.boolean(),
})

export const settingsSchema = z
  .object({
    competitionName: trimmed(3, 120, 'Competition name'),
    shortName: trimmed(2, 40, 'Short name'),
    tagline: optionalTrimmed(200, 'Tagline').transform((v) => v ?? null),
    announcement: optionalTrimmed(300, 'Announcement').transform((v) => v ?? null),
    votePrice: z.coerce.number().int().min(1, 'Price must be at least ₦1').max(1000000),
    minVotes: z.coerce.number().int().min(1).max(1000000),
    maxVotes: z.coerce.number().int().min(1).max(1000000),
    whatsappNumber: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v.replace(/[^0-9]/g, '') : null))
      .refine((v) => v === null || /^[0-9]{10,15}$/.test(v), 'Use international format, e.g. 2348012345678'),
    contactEmail: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || z.email().safeParse(v).success, 'Enter a valid e-mail'),
    contactPhone: optionalTrimmed(30, 'Phone').transform((v) => v ?? null),
    instagramUrl: optionalUrl,
    facebookUrl: optionalUrl,
    xUrl: optionalUrl,
    tiktokUrl: optionalUrl,
    youtubeUrl: optionalUrl,
  })
  .refine((v) => v.maxVotes >= v.minVotes, { message: 'Maximum must be at least the minimum', path: ['maxVotes'] })

export const newAdminSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid e-mail')),
  fullName: optionalTrimmed(100, 'Name').transform((v) => v ?? null),
  role: z.enum(['admin', 'super_admin']),
  // Empty means "none given": fine when the person already has a login.
  password: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string().min(10, 'Temporary password must be at least 10 characters').max(72).optional(),
  ),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(10, 'Use at least 10 characters').max(72, 'Use at most 72 characters'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'The two new passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'Choose a password different from the current one',
    path: ['newPassword'],
  })

/** First issue per field, for inline form errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form')
    if (!out[key]) out[key] = issue.message
  }
  return out
}
