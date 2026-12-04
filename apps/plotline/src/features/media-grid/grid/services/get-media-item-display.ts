import type { MediaDisplay } from '../../types'

import {
  formatEpisodeCount,
  formatReleaseYear,
  formatRuntime,
  getTitleHref,
} from './media-display-helpers'

type GetMediaItemDisplayProps = {
  href?: string
  media: MediaDisplay
  subtitle?: string
  variant?: 'grid' | 'list'
}

/**
 * Title link and subtitle text for a media card.
 *
 * A passed `subtitle` replaces the generated text. Otherwise the card shows the
 * year, and the list variant also includes the runtime or episode count. The
 * media-type icon is rendered by the card.
 *
 * @param options.href - Overrides the title link
 * @param options.media - Card fields
 * @param options.subtitle - Replaces the generated subtitle when set
 * @param options.variant - `grid` shows the year. `list` also shows the length
 * @returns The link, the override subtitle, and the generated text parts
 */
export function getMediaItemDisplay({
  href,
  media,
  subtitle,
  variant = 'grid',
}: GetMediaItemDisplayProps) {
  const { posterPath, releaseDate } = media
  const releaseYear = formatReleaseYear(releaseDate)
  const titleHref = href ?? getTitleHref(media)
  const length =
    media.mediaType === 'movie'
      ? formatRuntime(media.runtime)
      : formatEpisodeCount(media.episodeCount)
  const showMediaCondition = posterPath ? posterPath.trim().length > 0 : false

  return {
    lengthLabel: variant === 'list' ? length : null,
    releaseYear,
    showMediaCondition,
    subtitle: subtitle ?? null,
    titleHref,
  }
}
