import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { FullLogo } from '@/components/brand/logo'
import { Alert } from '@/components/ui/primitives'
import { adminSetupStatus } from '@/lib/admin/setup'
import { SetupForm } from './setup-form'

export const metadata: Metadata = { title: 'Admin setup' }

async function SetupBody() {
  await connection()
  const { status: availability, reason } = await adminSetupStatus()
  if (availability === 'done') {
    return (
      <Alert tone="gold" title="Setup is complete">
        An admin account already exists, so this page is switched off.{' '}
        <Link href="/admin/login" className="font-semibold underline">
          Sign in here
        </Link>
        .
      </Alert>
    )
  }
  if (availability !== 'available') {
    return (
      <Alert tone="red" title="Not connected">
        The website cannot reach the database with its secret key. Check the Supabase settings in Vercel, redeploy, then reload
        this page.
        {reason && <span className="mt-2 block text-xs opacity-80">Reason: {reason}</span>}
      </Alert>
    )
  }
  return <SetupForm />
}

export default function AdminSetupPage() {
  return (
    <main className="grain relative flex min-h-dvh items-center justify-center overflow-clip px-5 py-16">
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[40rem] -translate-x-1/2 rounded-full bg-gold-500/[0.12] blur-[120px]" aria-hidden />
      <div className="relative w-full max-w-md">
        <div className="flex justify-center">
          <FullLogo className="w-64" />
        </div>
        <div className="mt-10 rounded-3xl border border-white/[0.08] bg-ink-850/90 p-8 shadow-2xl backdrop-blur">
          <h1 className="font-display text-3xl uppercase">Admin setup</h1>
          <p className="mt-1 text-sm text-mist">One-time setup of the main admin account. It switches off once used.</p>
          <div className="mt-6">
            <Suspense fallback={<p className="text-sm text-mist">Checking…</p>}>
              <SetupBody />
            </Suspense>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-smoke">
          <Link href="/admin/login" className="hover:text-gold-200">
            Already set up? Sign in →
          </Link>
        </p>
      </div>
    </main>
  )
}
