import type { LibraryItem, Media, WatchlistMembership } from '@plotline/payload-types'

import type { MediaDisplay } from '@/features/media-grid/types'

import {
  formatReleaseYear,
  formatRuntime,
  formatTvDurationLabel,
  getMediaId,
} from '@/features/media-grid/grid/services/media-display-helpers'

import type {
  LibraryItemDrawerProgress,
  LibraryItemDrawerViewModel,
  LibraryItemDrawerWatchlist,
  LibraryItemSource,
} from '../types'

const LIBRARY_ITEM_SOURCE_LABELS: Record<LibraryItemSource, string> = {
  import: 'Import',
  manual: 'Manual',
  recommendation: 'Recommendation',
}

type ToLibraryItemDrawerViewModelInput = {
  item: LibraryItem
  media: Media
  mediaDisplay: MediaDisplay
  memberships?: WatchlistMembership[]
}

export function getLibraryItemSourceLabel(source: LibraryItemSource | null): null | string {
  if (!source) {
    return null
  }

  return LIBRARY_ITEM_SOURCE_LABELS[source]
}

/**
 * Drawer fields for one library item.
 *
 * @param options.item - Library row
 * @param options.media - Catalog row for the title
 * @param options.mediaDisplay - Card fields derived from `media`
 * @param options.memberships - Watchlists that include this title
 * @returns Labels, progress, and watchlist chips for the drawer
 */
export function toLibraryItemDrawerViewModel({
  item,
  media,
  mediaDisplay,
  memberships = [],
}: ToLibraryItemDrawerViewModelInput): LibraryItemDrawerViewModel {
  const {
    completedAt,
    id,
    lastWatchedAt,
    personalNotes,
    progress,
    rewatchCount,
    source,
    startedAt,
    status,
  } = item
  const { releaseDate, runtime, title } = mediaDisplay
  const releaseYear = formatReleaseYear(releaseDate)
  const episodeCount = mediaDisplay.mediaType === 'tv' ? (mediaDisplay.episodeCount ?? null) : null
  const seasonCount = mediaDisplay.mediaType === 'tv' ? (mediaDisplay.seasonCount ?? null) : null

  return {
    completedAt: completedAt ?? null,
    episodeCount,
    lastWatchedAt: lastWatchedAt ?? null,
    libraryItemId: id,
    media: mediaDisplay,
    mediaId: getMediaId(media),
    mediaType: mediaDisplay.mediaType,
    personalNotes: personalNotes ?? null,
    progress: toLibraryItemDrawerProgress(progress),
    releaseYear,
    rewatchCount: rewatchCount ?? null,
    runtimeLabel: mediaDisplay.mediaType === 'movie' ? formatRuntime(runtime) : null,
    seasonCount,
    source: source ?? null,
    startedAt: startedAt ?? null,
    status,
    title,
    tvDurationLabel:
      mediaDisplay.mediaType === 'tv'
        ? formatTvDurationLabel(mediaDisplay.seasonCount, mediaDisplay.episodeCount)
        : null,
    watchlists: toLibraryItemDrawerWatchlists(memberships),
  }
}

function toLibraryItemDrawerProgress(progress: LibraryItem['progress']): LibraryItemDrawerProgress {
  if (progress.type === 'movie') {
    return {
      type: 'movie',
      watched: progress.watched ?? null,
    }
  }

  return {
    episodesWatched: progress.episodesWatched ?? null,
    lastEpisode: progress.lastEpisode ?? null,
    lastSeason: progress.lastSeason ?? null,
    seasonsCompleted: progress.seasonsCompleted ?? null,
    type: 'tv',
  }
}

function toLibraryItemDrawerWatchlists(
  memberships: WatchlistMembership[],
): LibraryItemDrawerWatchlist[] {
  return memberships.flatMap((membership) => {
    const watchlist = membership.watchlist

    if (typeof watchlist !== 'object') {
      return []
    }

    return [
      {
        id: watchlist.id,
        name: watchlist.name,
        slug: watchlist.slug,
      },
    ]
  })
}
