import type { TmdbTitleWatchProviders } from '../tmdb/schemas'

import { parseReleaseDate } from '../utils/dates'

const DEFAULT_WATCH_REGION = 'US'

export type CatalogFilters = {
  genreIds?: null | readonly number[]
  providerKeys?: null | readonly string[]
  ratingMax?: null | number
  ratingMin?: null | number
  runtimeMax?: null | number
  runtimeMin?: null | number
  yearMax?: null | number
  yearMin?: null | number
}

export type CatalogFilterSubject = {
  flatrateProviderKeys?: null | readonly string[]
  genres?: null | readonly { tmdbId: number }[]
  releaseDate?: null | string
  runtime?: null | number
  voteAverage?: null | number
}

export type ReleaseDateBounds = {
  max: null | string
  min: null | string
}

/**
 * Flatrate provider identity for one country.
 *
 * The region is trimmed and uppercased. A blank or one-character region becomes `US`,
 * matching the profile watch-region fallback, so `us` and a missing region both key as `US:8`.
 *
 * @param region - ISO 3166-1 country code, or a blank value that falls back to `US`
 * @param providerId - TMDB watch-provider id
 * @returns A `REGION:id` key such as `US:8`
 */
export function flatrateProviderKey(region: null | string | undefined, providerId: number): string {
  return `${normalizeWatchRegion(region)}:${providerId}`
}

/**
 * Flatrate offer keys for every country on a TMDB watch-provider payload.
 *
 * Only `results[region].flatrate` is read. Rent, buy, ads, and free offers stay out of the
 * snapshot, matching discover's flatrate monetization filter. Keys are deduped and sorted
 * by region, then provider id.
 *
 * @param providers - Parsed TMDB title watch-provider response
 * @returns Sorted `REGION:id` keys, empty when no country has a flatrate offer
 */
export function flatrateProviderKeysFromTitleProviders({
  results,
}: TmdbTitleWatchProviders): string[] {
  const keys = new Set<string>()

  for (const [region, country] of Object.entries(results)) {
    if (country.flatrate == null) {
      continue
    }

    for (const provider of country.flatrate) {
      keys.add(flatrateProviderKey(region, provider.provider_id))
    }
  }

  return [...keys].sort(compareFlatrateProviderKeys)
}

/**
 * True when a title satisfies every active catalog filter.
 *
 * Genre, year, vote average, runtime, and provider groups are combined with AND. An empty
 * or missing group does not constrain the title. Genres match when any selected id is in
 * `genres[].tmdbId`. Providers match when any selected `REGION:id` key is present. Year,
 * vote average, and runtime use inclusive bounds, and a missing title value does not match
 * once that bound is set.
 *
 * @param subject - Title fields the filters read
 * @param filters - Active catalog filters. Status and media type are applied by the caller
 * @returns Whether the title matches
 */
export function matchesCatalogFilters(
  subject: CatalogFilterSubject,
  filters: CatalogFilters,
): boolean {
  const { flatrateProviderKeys, genres, releaseDate, runtime, voteAverage } = subject
  const { genreIds, providerKeys, ratingMax, ratingMin, runtimeMax, runtimeMin, yearMax, yearMin } =
    filters

  return (
    matchesGenreIds(genres, genreIds) &&
    matchesReleaseYear(releaseDate, yearMin, yearMax) &&
    matchesInclusiveBound(voteAverage, ratingMin, ratingMax) &&
    matchesInclusiveBound(runtime, runtimeMin, runtimeMax) &&
    matchesProviderKeys(flatrateProviderKeys, providerKeys)
  )
}

/**
 * Inclusive calendar bounds for a release-year filter.
 *
 * `yearMin` becomes `YYYY-01-01` and `yearMax` becomes `YYYY-12-31`. A missing year, or a
 * year that is not an integer from 0 through 9999, leaves that side `null`.
 *
 * @param yearMin - Earliest release year, inclusive
 * @param yearMax - Latest release year, inclusive
 * @returns Date strings the library query can compare to `releaseDate`
 */
export function releaseDateBounds(
  yearMin?: null | number,
  yearMax?: null | number,
): ReleaseDateBounds {
  return {
    max: toReleaseYearBound(yearMax, '12-31'),
    min: toReleaseYearBound(yearMin, '01-01'),
  }
}

function compareFlatrateProviderKeys(left: string, right: string): number {
  const leftSeparator = left.indexOf(':')
  const rightSeparator = right.indexOf(':')
  const leftRegion = left.slice(0, leftSeparator)
  const rightRegion = right.slice(0, rightSeparator)

  if (leftRegion !== rightRegion) {
    return leftRegion < rightRegion ? -1 : 1
  }

  return Number(left.slice(leftSeparator + 1)) - Number(right.slice(rightSeparator + 1))
}

function isFiniteBound(value: null | number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isReleaseYear(year: null | number | undefined): year is number {
  return typeof year === 'number' && Number.isInteger(year) && year >= 0 && year <= 9999
}

// A genre filter matches when any selected TMDB id is on the title.
function matchesGenreIds(
  genres: CatalogFilterSubject['genres'],
  genreIds: CatalogFilters['genreIds'],
): boolean {
  if (genreIds == null || genreIds.length === 0) {
    return true
  }

  if (genres == null) {
    return false
  }

  const selectedIds = new Set(genreIds)

  return genres.some((genre) => selectedIds.has(genre.tmdbId))
}

// Once either bound is set, a missing value does not match. Both ends are inclusive.
function matchesInclusiveBound(
  value: null | number | undefined,
  minimum: null | number | undefined,
  maximum: null | number | undefined,
): boolean {
  if (!isFiniteBound(minimum) && !isFiniteBound(maximum)) {
    return true
  }

  if (!isFiniteBound(value)) {
    return false
  }

  if (isFiniteBound(minimum) && value < minimum) {
    return false
  }

  if (isFiniteBound(maximum) && value > maximum) {
    return false
  }

  return true
}

// A provider filter matches when any selected `REGION:id` key is on the title.
function matchesProviderKeys(
  flatrateProviderKeys: CatalogFilterSubject['flatrateProviderKeys'],
  providerKeys: CatalogFilters['providerKeys'],
): boolean {
  if (providerKeys == null || providerKeys.length === 0) {
    return true
  }

  if (flatrateProviderKeys == null) {
    return false
  }

  const present = new Set(flatrateProviderKeys)

  return providerKeys.some((key) => present.has(key))
}

// Year filters use the same calendar bounds the library query compares to `releaseDate`.
function matchesReleaseYear(
  releaseDate: CatalogFilterSubject['releaseDate'],
  yearMin: CatalogFilters['yearMin'],
  yearMax: CatalogFilters['yearMax'],
): boolean {
  const { max, min } = releaseDateBounds(yearMin, yearMax)

  if (max == null && min == null) {
    return true
  }

  const releaseDay = toReleaseDay(releaseDate)

  if (releaseDay == null) {
    return false
  }

  if (min != null && releaseDay < min) {
    return false
  }

  if (max != null && releaseDay > max) {
    return false
  }

  return true
}

// Same fallback and casing as the profile watch region (`resolveProfileWatchRegion`).
function normalizeWatchRegion(region?: null | string): string {
  const trimmed = region?.trim()

  if (trimmed && trimmed.length >= 2) {
    return trimmed.toUpperCase()
  }

  return DEFAULT_WATCH_REGION
}

function toReleaseDay(releaseDate: null | string | undefined): null | string {
  const date = parseReleaseDate(releaseDate)

  if (date == null) {
    return null
  }

  return date.toISOString().slice(0, 10)
}

function toReleaseYearBound(year: null | number | undefined, monthDay: string): null | string {
  if (!isReleaseYear(year)) {
    return null
  }

  return `${String(year).padStart(4, '0')}-${monthDay}`
}
