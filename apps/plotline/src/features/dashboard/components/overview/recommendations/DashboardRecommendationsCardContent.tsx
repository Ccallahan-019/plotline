import { UseQueryResult } from '@tanstack/react-query'
import Link from 'next/link'

import { MediaPoster } from '@/components/media/MediaPoster'
import { Item, ItemContent, ItemHeader, ItemTitle } from '@/components/ui/item'
import { ItemGroup } from '@/components/ui/item'
import { dashboardTitleHref } from '@/features/dashboard/services/format-dashboard'
import { DashboardRecommendations } from '@/features/dashboard/types'
import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

import { DashboardWidgetError } from '../../state/DashboardWidgetError'
import { DashboardRecommendationsCardContentSkeleton } from './DashboardRecommendationsCardContentSkeleton'

type DashboardRecommendationsCardContentProps = {
  query: UseQueryResult<NoInfer<DashboardRecommendations>, Error>
}

export function DashboardRecommendationsCardContent({
  query,
}: DashboardRecommendationsCardContentProps) {
  const { data, isError, isLoading, refetch } = query

  if (isLoading) {
    return <DashboardRecommendationsCardContentSkeleton />
  }

  if (isError) {
    return <DashboardWidgetError message="Couldn't load recommendations." onRetry={refetch} />
  }

  if (!data || data.items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nothing new to suggest from those titles.</p>
    )
  }

  return (
    <ItemGroup className="flex-row">
      {data.items.map((item) => (
        <Item className="w-36 flex-col items-start p-0" key={`${item.mediaType}-${item.tmdbId}`}>
          <ItemHeader className="basis-auto">
            <Link href={dashboardTitleHref(item.mediaType, item.tmdbId)}>
              <MediaPoster
                alt={item.title}
                className="w-36 rounded-sm"
                ratio={2 / 3}
                sizes="144px"
                src={tmdbMediaUrl(item.posterPath, 'w185')}
              />
            </Link>
          </ItemHeader>
          <ItemContent>
            <ItemTitle className="line-clamp-1 w-36 min-w-0 flex-1 truncate">
              {item.title}
            </ItemTitle>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  )
}
