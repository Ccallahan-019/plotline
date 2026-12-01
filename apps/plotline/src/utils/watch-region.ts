import { DEFAULT_WATCH_REGION, normalizeWatchRegion } from '@plotline/shared/utils'

export { DEFAULT_WATCH_REGION }

// Two-letter query override. `UK` is returned as TMDB's `GB`.
export function parseWatchRegionOverride(value: null | string): string | undefined {
  const trimmed = value?.trim()

  if (!trimmed || !/^[A-Za-z]{2}$/.test(trimmed)) {
    return undefined
  }

  return normalizeWatchRegion(trimmed)
}

// Profile region as the ISO code TMDB uses. `USA` becomes `US`. Anything that is not a two-letter code falls back to `US`.
export function resolveProfileWatchRegion(region?: null | string): string {
  return normalizeWatchRegion(region)
}
