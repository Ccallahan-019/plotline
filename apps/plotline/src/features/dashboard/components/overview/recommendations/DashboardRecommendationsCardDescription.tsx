import { UseQueryResult } from '@tanstack/react-query'

import { CardDescription } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { DashboardRecommendations } from '@/features/dashboard/types'

type DashboardRecommendationsCardDescriptionProps = {
  query: UseQueryResult<NoInfer<DashboardRecommendations>, Error>
}

const REASON_PREFIX: Record<Exclude<DashboardRecommendations['reason'], null>, string> = {
  completed: 'Because you finished',
  rated: 'Because you rated',
}

export function DashboardRecommendationsCardDescription({
  query,
}: DashboardRecommendationsCardDescriptionProps) {
  const { data, isError, isLoading } = query

  if (isLoading) {
    return <DashboardRecommendationsCardDescriptionSkeleton />
  }

  // The poster area shows the error and the retry action.
  if (isError) {
    return null
  }

  const reason = data == null ? null : recommendationReason(data)

  if (reason == null) {
    return null
  }

  return <CardDescription>{reason}</CardDescription>
}

function DashboardRecommendationsCardDescriptionSkeleton() {
  return (
    <CardDescription aria-hidden className="mt-0.5 flex flex-col gap-1.5">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/5" />
    </CardDescription>
  )
}

// Subtitle for a seeded card. Null when the payload has no reason to explain.
function recommendationReason(recommendations: DashboardRecommendations): null | string {
  const { reason, seeds } = recommendations

  if (reason == null || seeds.length === 0) {
    return null
  }

  const titles = seeds.map((seed) => seed.title)
  const list =
    titles.length <= 1 ? (titles[0] ?? 'what you have watched') : `${titles[0]} and ${titles[1]}`

  return `${REASON_PREFIX[reason]} ${list}`
}
