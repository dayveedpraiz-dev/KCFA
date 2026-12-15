'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { adminSetupAvailability, setupCodeMatches } from '@/lib/admin/setup'
import { createServiceClient } from '@/lib/supabase/service'
import { createSessionClient } from '@/lib/supabase/server'

export type SetupState = { error?: string; email?: string; name?: string }

const setupSchema = z
  .object({
    code: z.string().trim().min(1, 'Enter the setup code.').max(100),
    name: z.string().trim().max(80).optional(),
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid e-mail address.')),
    password: z.string().min(10, 'The password must be at least 10 characters.').max(72, 'The password must be at most 72 characters.'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'The two passwords do not match.', path: ['confirm'] })

export async function createFirstAdmin(_prev: SetupState, formData: FormData): Promise<SetupState> {
  const raw = {
    code: String(formData.get('code') ?? ''),
    name: String(formData.get('name') ?? '') || undefined,
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
    confirm: String(formData.get('confirm') ?? ''),
  }
  const keep = { email: raw.email, name: raw.name }

  const availability = await adminSetupAvailability()
  if (availability === 'done') return { error: 'Setup is already complete. Sign in at /admin/login.' }
  if (availability !== 'available') {
    return { error: 'The website cannot reach the database with its secret key. Check the Vercel settings and try again.' }
  }

  const parsed = setupSchema.safeParse(raw)
  if (!parsed.success) return { ...keep, error: parsed.error.issues[0]?.message ?? 'Please check the form.' }
  if (!setupCodeMatches(parsed.data.code)) return { ...keep, error: 'That setup code is not correct.' }

  const { email, password, name } = parsed.data
  const service = createServiceClient()

  // Use the existing login for this e-mail if there is one, otherwise create it.
  let userId: string | null = null
  for (let page = 1; page <= 20 && !userId; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 })
    if (error) return { ...keep, error: 'Could not read the user list. Please try again.' }
    userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null
    if (data.users.length < 200) break
  }
  if (userId) {
    const { error } = await service.auth.admin.updateUserById(userId, { password, email_confirm: true })
    if (error) return { ...keep, error: `Could not set the password: ${error.message}` }
  } else {
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: name ? { full_name: name } : {},
    })
    if (error || !data.user) return { ...keep, error: `Could not create the login: ${error?.message ?? 'unknown error'}` }
    userId = data.user.id
  }

  const { error: roleError } = await service
    .from('admin_users')
    .upsert({ user_id: userId, email, full_name: name ?? null, role: 'super_admin', is_active: true }, { onConflict: 'user_id' })
  if (roleError) return { ...keep, error: `Could not save the admin role: ${roleError.message}` }

  // Sign straight in.
  const session = await createSessionClient()
  const { error: signInError } = await session.auth.signInWithPassword({ email, password })
  if (signInError) redirect('/admin/login')
  redirect('/admin')
}
