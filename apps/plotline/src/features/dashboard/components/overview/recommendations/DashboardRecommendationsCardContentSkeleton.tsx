import { AspectRatio } from '@/components/ui/aspect-ratio'
import { Item, ItemContent, ItemGroup, ItemHeader, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { RECOMMENDATION_POSTER_LIMIT } from '@/features/dashboard/services/recommendations'
import { cn } from '@/lib/utils'

const TITLE_WIDTHS = ['w-28', 'w-24', 'w-32', 'w-20'] as const

export function DashboardRecommendationsCardContentSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading recommendations.</span>
      <ItemGroup aria-hidden className="flex-row">
        {Array.from({ length: RECOMMENDATION_POSTER_LIMIT }, (_, index) => (
          <RecommendationPosterSkeleton
            key={index}
            titleClassName={TITLE_WIDTHS[index % TITLE_WIDTHS.length] ?? 'w-24'}
          />
        ))}
      </ItemGroup>
    </div>
  )
}

function RecommendationPosterSkeleton({ titleClassName }: { titleClassName: string }) {
  return (
    <Item className="w-36 flex-col items-start gap-3 p-0">
      <ItemHeader className="basis-auto">
        <AspectRatio className="w-36" ratio={2 / 3}>
          <Skeleton className="absolute inset-0 rounded-sm" />
        </AspectRatio>
      </ItemHeader>
      <ItemContent>
        <ItemTitle className="w-full">
          <Skeleton className={cn('h-4.5', titleClassName)} />
        </ItemTitle>
      </ItemContent>
    </Item>
  )
}
