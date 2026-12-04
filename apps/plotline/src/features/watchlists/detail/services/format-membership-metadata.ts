import type { Media } from '@plotline/payload-types'

import {
  formatEpisodeCount,
  formatRuntime,
} from '@/features/media-grid/grid/services/media-display-helpers'

/**
 * Second metadata line for a membership row: when the title was added.
 *
 * @param addedAt - Membership `addedAt` timestamp
 * @returns `Added to list …`, or `null` when `addedAt` cannot be parsed
 */
export function formatAddedToListLabel(addedAt: string): null | string {
  const addedLabel = formatAddedToListDate(addedAt)

  return addedLabel ? `Added ${addedLabel}` : null
}

/**
 * Facts line under a membership description: primary genre and length.
 *
 * Films use runtime. Series use the episode count. Either part is omitted when
 * it is missing. Returns `null` when media is absent or both parts are, so the
 * row can skip an empty line.
 *
 * @param media - Populated media, or `null` when the row has no title metadata
 * @returns A middle-dot separated line, or `null` when there is nothing to show
 */
export function formatMembershipFactsLabel(media: Media | null): null | string {
  if (!media) {
    return null
  }

  const { genres, mediaType, runtime, tvMeta } = media
  const length =
    mediaType === 'movie' ? formatRuntime(runtime) : formatEpisodeCount(tvMeta?.episodeCount)
  const line = [primaryGenreName(genres), length]
    .filter((part): part is string => part != null && part.length > 0)
    .join(' · ')

  return line.length > 0 ? line : null
}

// Localized medium date, or `null` when `addedAt` cannot be parsed.
function formatAddedToListDate(addedAt: string): null | string {
  const date = new Date(addedAt)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

// First non-blank genre, or `null` when the title lists none.
function primaryGenreName(genres: Media['genres']): null | string {
  const name = genres?.map((genre) => genre.name.trim()).find((genreName) => genreName.length > 0)

  return name ?? null
}
