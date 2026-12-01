/** Region used when a profile has no usable watch region. */
export const DEFAULT_WATCH_REGION = 'US'

const WATCH_REGION_ALIASES: Record<string, string> = {
  UK: 'GB',
}

/**
 * ISO 3166-1 alpha-2 code TMDB uses for a watch region.
 *
 * The value is trimmed and uppercased. `UK` becomes `GB`, because TMDB stores United
 * Kingdom flatrate offers under `GB`. A blank or one-character value falls back to `US`.
 *
 * @param region - Profile region, query override, or TMDB results key
 * @returns Region code safe to store in a `REGION:id` provider key
 */
export function normalizeWatchRegion(region?: null | string): string {
  const trimmed = region?.trim()

  if (trimmed == null || trimmed.length < 2) {
    return DEFAULT_WATCH_REGION
  }

  const uppercased = trimmed.toUpperCase()

  return WATCH_REGION_ALIASES[uppercased] ?? uppercased
}
