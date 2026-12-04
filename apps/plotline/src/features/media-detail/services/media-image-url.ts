import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

// TMDB serves stills at w92, w185, w300 and original, and backdrops at w300, w780, w1280 and
// original. Any other size 404s, so each image kind has its own width.
const EPISODE_BACKDROP_FALLBACK_WIDTH = 'w780'
const EPISODE_STILL_WIDTH = 'w300'
const TITLE_BACKDROP_WIDTH = 'w1280'

/**
 * Episode still URL, using the series backdrop when the still is missing.
 *
 * A season cached before `still_path` was stored has no field, so those episodes
 * use the backdrop until that cache refreshes. The still is a `w300` image and the
 * backdrop fallback is `w780`, because TMDB offers different sizes for each.
 *
 * @param stillPath - TMDB episode still, or empty when the episode has none
 * @param backdropPath - Series backdrop used when `stillPath` is missing
 * @returns An image URL at a size TMDB serves for that image, or `null` when both paths are missing
 */
export function episodeStillUrl(
  stillPath: null | string | undefined,
  backdropPath: null | string | undefined,
): null | string {
  return (
    tmdbMediaUrl(stillPath, EPISODE_STILL_WIDTH) ??
    tmdbMediaUrl(backdropPath, EPISODE_BACKDROP_FALLBACK_WIDTH)
  )
}

/**
 * Backdrop URL used by the title detail hero.
 *
 * @param path - TMDB backdrop path, or empty when the title has no still
 * @returns A `w1280` image URL, or `null` when `path` is missing
 */
export function titleBackdropUrl(path: null | string | undefined): null | string {
  return tmdbMediaUrl(path, TITLE_BACKDROP_WIDTH)
}
