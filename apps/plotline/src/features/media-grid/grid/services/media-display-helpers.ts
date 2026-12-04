import type { LibraryItem, Media } from '@plotline/payload-types'
import type { MediaType } from '@plotline/shared/constants'
import type { TmdbSearchResultItem } from '@plotline/shared/tmdb'

import { MediaDisplay } from '../../types'

const MEDIA_TYPE_LABELS = {
  movie: 'Film',
  tv: 'Series',
} as const satisfies Record<MediaType, 'Film' | 'Series'>

// Series length for a card: `1 episode`, `12 episodes`, or `null` when the count is missing.
export function formatEpisodeCount(episodeCount?: null | number): null | string {
  if (!episodeCount) {
    return null
  }

  return episodeCount === 1 ? '1 episode' : `${episodeCount} episodes`
}

export function formatReleaseYear(releaseDate?: null | string): null | string {
  if (!releaseDate) {
    return null
  }

  const year = releaseDate.slice(0, 4)

  return /^\d{4}$/.test(year) ? year : null
}

export function formatRuntime(runtime?: null | number): null | string {
  if (!runtime) {
    return null
  }

  const hours = Math.floor(runtime / 60)
  const minutes = runtime % 60

  return `${hours}h ${minutes}m`
}

export function formatSeasonCount(seasonCount?: null | number): null | string {
  if (!seasonCount) {
    return null
  }

  return seasonCount === 1 ? '1 season' : `${seasonCount} seasons`
}

export function formatTvDurationLabel(
  seasonCount?: null | number,
  episodeCount?: null | number,
): null | string {
  const parts = [formatSeasonCount(seasonCount), formatEpisodeCount(episodeCount)].filter(
    (part): part is string => part != null,
  )

  return parts.length > 0 ? parts.join(' · ') : null
}

export function getMediaFromLibraryItem(item: LibraryItem): Media | null {
  return typeof item.media === 'object' ? item.media : null
}

export function getMediaId(media: Media | number): number {
  return typeof media === 'object' ? media.id : media
}

export function getTitleHref(media: MediaDisplay): string {
  const tmdbId = media.tmdbId

  if (tmdbId === undefined) {
    return '/dashboard/library'
  }

  return `/dashboard/title/${media.mediaType}/${tmdbId}`
}

/**
 * Short name for a catalog media type.
 *
 * @param mediaType - `movie` or `tv`
 * @returns `Film` or `Series`
 */
export function mediaTypeLabel(mediaType: MediaType): 'Film' | 'Series' {
  return MEDIA_TYPE_LABELS[mediaType]
}

export function toMediaDisplayFromLibraryItem(item: LibraryItem): MediaDisplay | null {
  const media = getMediaFromLibraryItem(item)

  if (!media) {
    return null
  }

  return toMediaDisplayFromMedia(media)
}

/**
 * Card fields for a catalog media row.
 *
 * @param media - Payload media document
 * @returns Display fields for grid cards and title links
 */
export function toMediaDisplayFromMedia(media: Media): MediaDisplay {
  if (media.mediaType === 'movie') {
    return {
      backdropPath: media.backdropPath,
      mediaType: 'movie',
      overview: media.overview,
      posterPath: media.posterPath,
      releaseDate: media.releaseDate,
      runtime: media.runtime,
      title: media.title,
      tmdbId: media.tmdbId,
      voteAverage: media.voteAverage ?? undefined,
    }
  }

  return {
    backdropPath: media.backdropPath,
    episodeCount: media.tvMeta?.episodeCount,
    mediaType: 'tv',
    overview: media.overview,
    posterPath: media.posterPath,
    releaseDate: media.releaseDate,
    runtime: media.runtime,
    seasonCount: media.tvMeta?.seasonCount,
    title: media.title,
    tmdbId: media.tmdbId,
    voteAverage: media.voteAverage ?? undefined,
  }
}

/**
 * Card fields for a TMDB search hit.
 *
 * Results that are not a movie or series are dropped.
 *
 * @param result - TMDB search result
 * @returns Display fields, or `null` when `media_type` is missing
 */
export function toMediaDisplayFromTmdbResult(result: TmdbSearchResultItem): MediaDisplay | null {
  const mediaType = result.media_type

  if (mediaType !== 'movie' && mediaType !== 'tv') {
    return null
  }

  const title =
    mediaType === 'movie'
      ? (result.title ?? result.original_title ?? 'Untitled')
      : (result.name ?? result.original_name ?? 'Untitled')

  if (mediaType === 'movie') {
    return {
      backdropPath: result.backdrop_path,
      mediaType: 'movie',
      overview: result.overview,
      posterPath: result.poster_path,
      releaseDate: result.release_date,
      runtime: result.runtime,
      title,
      tmdbId: result.id,
      voteAverage: result.vote_average,
    }
  }

  return {
    backdropPath: result.backdrop_path,
    episodeCount: result.number_of_episodes,
    mediaType: 'tv',
    overview: result.overview,
    posterPath: result.poster_path,
    releaseDate: result.release_date ?? result.first_air_date,
    title,
    tmdbId: result.id,
    voteAverage: result.vote_average,
  }
}
