'use client'

import { LibraryItem } from '@plotline/payload-types'
import Link from 'next/link'

import { MediaPoster } from '@/components/media/MediaPoster'
import { MediaTypeIcon } from '@/components/media/MediaTypeIcon'
import { MetadataLine } from '@/components/media/MetadataLine'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { useEpisodeTitle } from '@/features/dashboard/hooks/use-episode-title'
import {
  continueWatchingEpisodeLookup,
  ContinueWatchingItem,
  continueWatchingStalledLabel,
} from '@/features/dashboard/services/continue-watching'
import { dashboardTitleHref } from '@/features/dashboard/services/format-dashboard'
import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

import { ContinueWatchingStalledBadge } from '../ContinueWatchingStalledBadge'
import { ContinueWatchingItemRowActions } from './ContinueWatchingItemRowActions'
import { ContinueWatchingRowMeter } from './ContinueWatchingRowMeter'

type ContinueWatchingItemRowProps = {
  item: ContinueWatchingItem
  libraryItem: LibraryItem | undefined
}

export function ContinueWatchingItemRow({ item, libraryItem }: ContinueWatchingItemRowProps) {
  const { contextLabel, logLabel, mediaType, posterPath, stalledDays, title, tmdbId } = item
  const href = dashboardTitleHref(mediaType, tmdbId)
  const src = tmdbMediaUrl(posterPath, 'w185')
  const stalledLabel = continueWatchingStalledLabel(stalledDays)
  const { isLoading, title: episodeTitle } = useEpisodeTitle(continueWatchingEpisodeLookup(item))

  return (
    <Item className="relative min-w-0 flex-wrap items-center hover:bg-muted/60 @min-[48rem]/cw:col-span-5 @min-[48rem]/cw:grid @min-[48rem]/cw:grid-cols-subgrid">
      <ItemMedia className="order-1 @min-[48rem]/cw:order-0">
        <MediaPoster alt="" className="w-12 rounded-sm" ratio={2 / 3} sizes="48px" src={src} />
      </ItemMedia>
      <ItemContent className="order-2 min-w-50 @min-[48rem]/cw:order-0 @min-[48rem]/cw:min-w-0">
        <ContinueWatchingItemTitle href={href} stalledLabel={stalledLabel} title={title} />
        <div className="flex min-w-0 flex-col">
          <ItemDescription className="line-clamp-1">
            <MetadataLine>
              <MediaTypeIcon mediaType={mediaType} />
              {contextLabel}
            </MetadataLine>
          </ItemDescription>
          <ContinueWatchingItemEpisodeTitle isLoading={isLoading} title={episodeTitle} />
        </div>
      </ItemContent>
      <ContinueWatchingRowMeter item={item} />
      <ContinueWatchingItemRowActions
        href={href}
        libraryItem={libraryItem}
        logLabel={logLabel}
        title={title}
      />
    </Item>
  )
}

function ContinueWatchingItemEpisodeTitle({
  isLoading,
  title,
}: {
  isLoading: boolean
  title: null | string
}) {
  if (isLoading) {
    return <Skeleton aria-hidden className="my-0.5 h-4 w-36" />
  }

  if (title == null) {
    return null
  }

  return <ItemDescription className="line-clamp-1">{title}</ItemDescription>
}

function ContinueWatchingItemTitle({
  href,
  stalledLabel,
  title,
}: {
  href: string
  stalledLabel: null | string
  title: string
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <ItemTitle className="line-clamp-none block w-auto min-w-0 shrink truncate">
        <Link
          className="block truncate rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-3 focus-visible:ring-ring/50"
          href={href}
        >
          {title}
        </Link>
      </ItemTitle>
      <ContinueWatchingStalledBadge className="shrink-0" label={stalledLabel} />
    </div>
  )
}
