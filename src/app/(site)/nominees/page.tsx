import type { Metadata } from 'next'
import { Suspense } from 'react'
import { NomineeGridFallback } from '@/components/site/home-sections'
import { NomineeExplorer } from '@/components/site/nominee-explorer'
import { PageHeader } from '@/components/site/page-header'
import { BackendNotice } from '@/components/site/site-chrome'
import { Container, Skeleton } from '@/components/ui/primitives'
import { getCategories, getContestants, getSettings } from '@/lib/data/public'
import { hasPublicData } from '@/lib/env'
import { getVotingPhase } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Nominees',
  description: 'Meet every KCFA 2026 nominee and vote for your favourite creative brand.',
}

async function NomineesLoader() {
  const [contestants, categories, settings] = await Promise.all([getContestants(), getCategories(), getSettings()])
  return (
    <NomineeExplorer
      initial={contestants}
      categories={categories.filter((c) => c.is_active)}
      votingOpen={getVotingPhase(settings) === 'open'}
    />
  )
}

function ExplorerFallback() {
  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row">
        <Skeleton className="h-12 flex-1 rounded-full" />
        <Skeleton className="h-12 w-48 rounded-full" />
      </div>
      <div className="mt-10">
        <NomineeGridFallback count={8} />
      </div>
    </div>
  )
}

export default function NomineesPage() {
  return (
    <>
      <PageHeader
        eyebrow="KCFA 2026"
        title="The"
        accent="nominees"
        description="Search, filter and back your favourite. Every vote is ₦100 and counts once the organisers verify your transfer."
      />
      <section className="py-14">
        <Container>
          {hasPublicData() ? (
            <Suspense fallback={<ExplorerFallback />}>
              <NomineesLoader />
            </Suspense>
          ) : (
            <BackendNotice />
          )}
        </Container>
      </section>
    </>
  )
}
