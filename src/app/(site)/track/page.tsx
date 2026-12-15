import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageHeader } from '@/components/site/page-header'
import { Container } from '@/components/ui/primitives'
import { TrackForm } from '@/components/vote/track-form'
import { REFERENCE_CODE_PATTERN } from '@/lib/validation'

export const metadata: Metadata = {
  title: 'Track my vote',
  description: 'Check whether your KCFA 2026 vote payment is pending, approved or rejected.',
  robots: { index: false },
}

type Props = { searchParams: Promise<{ ref?: string | string[] }> }

async function TrackLoader({ searchParams }: Props) {
  const { ref } = await searchParams
  const value = (Array.isArray(ref) ? ref[0] : ref)?.trim().toUpperCase() ?? ''
  return <TrackForm initialReference={REFERENCE_CODE_PATTERN.test(value) ? value : ''} />
}

export default function TrackPage({ searchParams }: Props) {
  return (
    <>
      <PageHeader
        eyebrow="Vote status"
        title="Track"
        accent="my vote"
        description="Enter the payment reference you received after submitting your receipt."
      />
      <section className="py-14">
        <Container>
          <Suspense fallback={<TrackForm initialReference="" />}>
            <TrackLoader searchParams={searchParams} />
          </Suspense>
        </Container>
      </section>
    </>
  )
}
