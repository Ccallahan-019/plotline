import Link from 'next/link'

import { MediaPoster } from '@/components/media/MediaPoster'
import { RatingStars } from '@/components/ratings/RatingStars'
import { Badge } from '@/components/ui/badge'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import { ShowIf } from '@/components/utils/ShowIf'
import { useEpisodeTitle } from '@/features/dashboard/hooks/use-episode-title'
import {
  watchedEpisodeLookup,
  type WatchedEpisodeLookup,
} from '@/features/dashboard/services/episode-title'
import { formatWatchedDate } from '@/features/dashboard/services/format-dashboard'
import { DashboardActivityRow } from '@/features/dashboard/types'
import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'
import { cn } from '@/lib/utils'

const WATCHED_LABEL = 'Watched'

type DashboardRecentlyWatchedRowProps = {
  row: DashboardActivityRow
  timeZone: string
}

export function DashboardRecentlyWatchedRow({ row, timeZone }: DashboardRecentlyWatchedRowProps) {
  const { detail, href, label, occurredAt, posterPath, rating, title } = row
  const ratingText = rating != null ? `${rating.toFixed(1)} / 10` : 'Not Rated'
  const hasRating = rating != null
  const episodeLookup = watchedEpisodeLookup(row)
  const watchedOn = formatWatchedDate(occurredAt, timeZone, new Date())

  return (
    <Item className="p-0">
      <ItemMedia>
        <MediaPoster
          alt=""
          className="w-16 rounded-sm"
          ratio={2 / 3}
          sizes="64px"
          src={tmdbMediaUrl(posterPath, 'w185')}
        />
      </ItemMedia>
      <div className="flex items-center gap-2 flex-wrap justify-between flex-1 sm:contents">
        <ItemContent className="min-w-37.5">
          <RowTitle href={href} title={title} />

          <EpisodeDetail
            detail={detail}
            lookup={episodeLookup}
            occurredAt={occurredAt}
            watchedOn={watchedOn}
          />
        </ItemContent>
        <ItemActions>
          <RowTrailing
            hasRating={hasRating}
            label={label}
            rating={rating}
            ratingText={ratingText}
          />
        </ItemActions>
      </div>
    </Item>
  )
}

function EpisodeDetail({
  detail,
  lookup,
  occurredAt,
  watchedOn,
}: {
  detail: null | string
  lookup: null | WatchedEpisodeLookup
  occurredAt: string
  watchedOn: null | string
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <RecentlyWatchedEpisodeLine detail={detail} lookup={lookup} />
      <WatchedOnDate dateTime={occurredAt} label={watchedOn} />
    </div>
  )
}

function RecentlyWatchedEpisodeLine({
  detail,
  lookup,
}: {
  detail: null | string
  lookup: null | WatchedEpisodeLookup
}) {
  const { title } = useEpisodeTitle(lookup)

  if (detail == null && title == null) {
    return null
  }

  return (
    <div className="flex min-w-0 items-baseline gap-2 mb-0.5">
      <ShowIf condition={detail != null}>
        <ItemDescription className="text-foreground shrink-0 text-nowrap">{detail}</ItemDescription>
      </ShowIf>
      <ShowIf condition={title != null}>
        <ItemDescription className="min-w-0 truncate">{title}</ItemDescription>
      </ShowIf>
    </div>
  )
}

function RowTitle({ href, title }: { href: null | string; title: string }) {
  if (href == null) {
    return <ItemTitle>{title}</ItemTitle>
  }

  return (
    <Link href={href}>
      <ItemTitle>{title}</ItemTitle>
    </Link>
  )
}

// Dropped and on-hold events stay in the watched feed, so they show their status in place of a rating.
function RowTrailing({
  hasRating,
  label,
  rating,
  ratingText,
}: {
  hasRating: boolean
  label: string
  rating: null | number
  ratingText: string
}) {
  if (label !== WATCHED_LABEL) {
    return <Badge variant="secondary">{label}</Badge>
  }

  return (
    <div className="flex items-center gap-2">
      {/* Stand in for inline ratings until ratings are implemented */}
      <RatingStars ratingOutOfTen={rating ?? 0} />
      <span className={cn(hasRating ? 'text-foreground text-sm' : 'text-muted-foreground text-xs')}>
        {ratingText}
      </span>
    </div>
  )
}

function WatchedOnDate({ dateTime, label }: { dateTime: string; label: null | string }) {
  if (label == null) {
    return null
  }

  return (
    <ItemDescription className="text-xs">
      <time dateTime={dateTime}>{label}</time>
    </ItemDescription>
  )
}
