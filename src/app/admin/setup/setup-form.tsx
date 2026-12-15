'use client'

import { useActionState } from 'react'
import { createFirstAdmin, type SetupState } from '@/app/admin/actions/setup'
import { Button } from '@/components/ui/button'
import { Alert, Field, Input } from '@/components/ui/primitives'
import { submitWithoutReset } from '@/lib/submit-without-reset'

export function SetupForm() {
  const [state, action, pending] = useActionState<SetupState, FormData>(createFirstAdmin, {})
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5">
      {state.error && <Alert tone="red">{state.error}</Alert>}
      <Field label="Setup code" htmlFor="code">
        <Input id="code" name="code" autoComplete="off" spellCheck={false} placeholder="KCFA-XXXX-XXXX-…" required />
      </Field>
      <Field label="Your name (optional)" htmlFor="name">
        <Input id="name" name="name" autoComplete="name" defaultValue={state.name} />
      </Field>
      <Field label="Admin e-mail" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email} />
      </Field>
      <Field label="Password (at least 10 characters)" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required />
      </Field>
      <Field label="Repeat password" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} maxLength={72} required />
      </Field>
      <Button type="submit" variant="gold" className="w-full" loading={pending}>
        Create admin account
      </Button>
    </form>
  )
}
