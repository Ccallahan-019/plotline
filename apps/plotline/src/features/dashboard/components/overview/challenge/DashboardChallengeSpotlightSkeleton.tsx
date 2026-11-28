import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const SPOTLIGHT_STAT_SKELETONS = [
  { labelClassName: 'w-16', valueClassName: 'w-6' },
  { labelClassName: 'w-14', valueClassName: 'w-8' },
] as const

export function DashboardChallengeSpotlightSkeleton() {
  return (
    <Card role="status" size="sm">
      <span className="sr-only">Loading challenges.</span>
      <CardHeader aria-hidden>
        <CardTitle className="mb-0.5">
          <Skeleton className="h-5 w-48" />
        </CardTitle>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <CardDescription>
            <Skeleton className="h-4 w-36" />
          </CardDescription>
          <Skeleton className="h-4 w-22 rounded-4xl" />
        </div>
      </CardHeader>
      <CardContent aria-hidden className="flex flex-col gap-4">
        <Skeleton className="h-2.5 w-full rounded-full" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <dl className="flex flex-wrap gap-x-6 gap-y-3">
            {SPOTLIGHT_STAT_SKELETONS.map((stat) => (
              <ChallengeSpotlightStatSkeleton
                key={stat.labelClassName}
                labelClassName={stat.labelClassName}
                valueClassName={stat.valueClassName}
              />
            ))}
          </dl>
          <Skeleton className="h-7 w-28 rounded-[min(var(--radius-md),12px)]" />
        </div>
      </CardContent>
    </Card>
  )
}

function ChallengeSpotlightStatSkeleton({
  labelClassName,
  valueClassName,
}: {
  labelClassName: string
  valueClassName: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Skeleton className={cn('h-4.5', valueClassName)} />
      <Skeleton className={cn('h-3', labelClassName)} />
    </div>
  )
}
