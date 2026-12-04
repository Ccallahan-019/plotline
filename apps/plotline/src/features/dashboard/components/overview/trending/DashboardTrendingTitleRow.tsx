import Link from 'next/link'

import { MediaBackdropCard } from '@/components/media/MediaBackdropCard'
import { MediaPoster } from '@/components/media/MediaPoster'
import { MediaTypeIcon } from '@/components/media/MediaTypeIcon'
import { MetadataLine } from '@/components/media/MetadataLine'
import { RatingBadge } from '@/components/ratings/RatingsBadge'
import { CardAction, CardHeader } from '@/components/ui/card'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { ShowIf } from '@/components/utils/ShowIf'
import { dashboardTitleHref } from '@/features/dashboard/services/format-dashboard'
import { trendingTitleLength } from '@/features/dashboard/services/trending'
import { TrendingTitle } from '@/features/dashboard/types'
import { titleBackdropUrl } from '@/features/media-detail/services/media-image-url'
import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

type DashboardTrendingTitleRowProps = {
  item: TrendingTitle
}

export function DashboardTrendingTitleRow({ item }: DashboardTrendingTitleRowProps) {
  const { backdropPath, mediaType, posterPath, releaseYear, title, tmdbId, voteAverage } = item

  const backdropUrl = titleBackdropUrl(backdropPath)
  const length = trendingTitleLength(item)
  const href = dashboardTitleHref(mediaType, tmdbId)
  const src = tmdbMediaUrl(posterPath, 'w185')

  return (
    <MediaBackdropCard
      backdropUrl={backdropUrl}
      imageSizes="280px"
      size="sm"
      wrapperClassName="lg:max-xl:w-1/3"
    >
      <CardHeader>
        <Item className="min-w-0 p-0">
          <ItemMedia>
            <Link href={href}>
              <MediaPoster
                alt={title}
                className="w-12 rounded-sm"
                ratio={2 / 3}
                sizes="64px"
                src={src}
              />
            </Link>
          </ItemMedia>
          <ItemContent className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <ItemTitle className="line-clamp-1 min-w-0 truncate">{title}</ItemTitle>
              <ShowIf condition={releaseYear != null}>
                <span className="shrink-0 text-xs">{releaseYear}</span>
              </ShowIf>
            </div>
            <ItemDescription>
              <MetadataLine>
                <MediaTypeIcon mediaType={mediaType} />
                {length}
              </MetadataLine>
            </ItemDescription>
          </ItemContent>
        </Item>
        <ShowIf condition={voteAverage != null}>
          <CardAction>
            <RatingBadge className="static" rating={voteAverage} />
          </CardAction>
        </ShowIf>
      </CardHeader>
    </MediaBackdropCard>
  )
}
