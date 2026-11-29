import { Fragment } from 'react/jsx-runtime'

import { AspectRatio } from '@/components/ui/aspect-ratio'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { ShowIf } from '@/components/utils/ShowIf'

const RECENTLY_WATCHED_SKELETON_ROWS = 4
const RATING_STAR_COUNT = 5

export function DashboardRecentlyWatchedListSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading recently watched titles.</span>
      <ItemGroup aria-hidden className="gap-2">
        {Array.from({ length: RECENTLY_WATCHED_SKELETON_ROWS }, (_, index) => (
          <Fragment key={index}>
            <DashboardRecentlyWatchedRowSkeleton />
            <ShowIf condition={index !== RECENTLY_WATCHED_SKELETON_ROWS - 1}>
              <ItemSeparator />
            </ShowIf>
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  )
}

function DashboardRecentlyWatchedRowSkeleton() {
  return (
    <Item className="p-0">
      <ItemMedia>
        <AspectRatio className="w-16" ratio={2 / 3}>
          <Skeleton className="absolute inset-0 rounded-sm" />
        </AspectRatio>
      </ItemMedia>
      <div className="flex flex-1 flex-wrap items-center justify-between gap-2 sm:contents">
        <ItemContent className="min-w-37.5 gap-2.5">
          <ItemTitle className="w-full">
            <Skeleton className="h-4 w-2/3 max-w-48" />
          </ItemTitle>
          {/* Keeps the poster top-aligned, matching a row that has a description. */}
          <div className="flex min-w-0 flex-col gap-2" data-slot="item-description">
            <div className="flex min-w-0 items-baseline gap-2">
              <Skeleton className="h-4 w-12 shrink-0" />
              <Skeleton className="h-4 w-1/2 max-w-40 min-w-0" />
            </div>
            <Skeleton className="h-3 w-16" />
          </div>
        </ItemContent>
        <ItemActions>
          <div className="flex items-center gap-2">
            <RatingStarsSkeleton />
            <Skeleton className="h-4 w-14" />
          </div>
        </ItemActions>
      </div>
    </Item>
  )
}

function RatingStarsSkeleton() {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: RATING_STAR_COUNT }, (_, index) => (
        <Skeleton className="size-4" key={index} />
      ))}
    </div>
  )
}
