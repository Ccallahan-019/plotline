/** Region used when a profile has no usable watch region. */
export const DEFAULT_WATCH_REGION = 'US'

const WATCH_REGION_ALIASES: Record<string, string> = {
  UK: 'GB',
  USA: 'US',
}

const ISO_ALPHA_2 = /^[A-Z]{2}$/

/**
 * ISO 3166-1 alpha-2 code TMDB uses for a watch region.
 *
 * The value is trimmed and uppercased. `UK` becomes `GB` and `USA` becomes `US`, because
 * TMDB stores those countries' flatrate offers under the alpha-2 code. A blank value, a
 * one-character value, or anything that is still not two letters falls back to `US`, so a
 * profile typo cannot build a provider key that no snapshot contains.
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
  const aliased = WATCH_REGION_ALIASES[uppercased] ?? uppercased

  if (!ISO_ALPHA_2.test(aliased)) {
    return DEFAULT_WATCH_REGION
  }

  return aliased
}
