import type { MediaStatus, MediaType } from '@plotline/shared/constants'

import type { LibraryItemSource } from '@/features/media-grid/filters/constants'
import type { MediaFilters } from '@/features/media-grid/filters/types'

import { normalizeMediaFilters } from '@/features/media-grid/filters/services/normalize-filters'

import type { LibraryItemsQuery } from '../types'

import { parseLibrarySort } from './resolve-library-sort'

const VALID_STATUSES = new Set<MediaStatus>([
  'completed',
  'dropped',
  'on_hold',
  'planned',
  'watching',
])

const VALID_MEDIA_TYPES = new Set<MediaType>(['movie', 'tv'])

const VALID_SOURCES = new Set<LibraryItemSource>(['import', 'manual', 'recommendation'])

/**
 * Reads a library page request from the BFF query string.
 *
 * Genre and provider ids are comma-separated. Year, rating, and runtime bounds are
 * single numbers. Default year and runtime ends are removed by normalization, so a
 * slider left at its end does not filter.
 *
 * @param searchParams - Query string from `/api/library-items`
 * @returns Page, sort, and the filters to apply
 */
export function parseLibraryItemsQuery(searchParams: URLSearchParams): LibraryItemsQuery {
  const filters: MediaFilters = {}
  const statuses = parseCsvStrings(searchParams.get('statuses'), VALID_STATUSES)
  const mediaTypes = parseCsvStrings(searchParams.get('mediaTypes'), VALID_MEDIA_TYPES)
  const sources = parseCsvStrings(searchParams.get('sources'), VALID_SOURCES)
  const watchlistIds = parseCsvNumbers(searchParams.get('watchlistIds'))
  const onWatchlist = parseOptionalBoolean(searchParams.get('onWatchlist'))
  const genreIds = parseCsvNumbers(searchParams.get('genreIds'))
  const providerIds = parseCsvNumbers(searchParams.get('providerIds'))
  const ratingMax = parseOptionalNumber(searchParams.get('ratingMax'))
  const ratingMin = parseOptionalNumber(searchParams.get('ratingMin'))
  const runtimeMax = parseOptionalNumber(searchParams.get('runtimeMax'))
  const runtimeMin = parseOptionalNumber(searchParams.get('runtimeMin'))
  const yearMax = parseOptionalNumber(searchParams.get('yearMax'))
  const yearMin = parseOptionalNumber(searchParams.get('yearMin'))

  if (statuses) {
    filters.statuses = statuses
  }

  if (mediaTypes) {
    filters.mediaTypes = mediaTypes
  }

  if (sources) {
    filters.sources = sources
  }

  if (watchlistIds) {
    filters.watchlistIds = watchlistIds
  }

  if (onWatchlist !== undefined) {
    filters.onWatchlist = onWatchlist
  }

  if (genreIds) {
    filters.genreIds = genreIds
  }

  if (providerIds) {
    filters.providerIds = providerIds
  }

  if (ratingMax !== undefined) {
    filters.ratingMax = ratingMax
  }

  if (ratingMin !== undefined) {
    filters.ratingMin = ratingMin
  }

  if (runtimeMax !== undefined) {
    filters.runtimeMax = runtimeMax
  }

  if (runtimeMin !== undefined) {
    filters.runtimeMin = runtimeMin
  }

  if (yearMax !== undefined) {
    filters.yearMax = yearMax
  }

  if (yearMin !== undefined) {
    filters.yearMin = yearMin
  }

  const mediaId = parsePositiveId(searchParams.get('mediaId'))

  return {
    filters: normalizeMediaFilters(filters),
    ...(mediaId != null ? { mediaId } : {}),
    page: parseOptionalNumber(searchParams.get('page')) ?? 1,
    pageSize: parseOptionalNumber(searchParams.get('pageSize')) ?? 24,
    sort: parseLibrarySort(searchParams.get('sort')),
  }
}

// Comma-separated numbers, ignoring blank and non-numeric tokens.
function parseCsvNumbers(value: null | string): number[] | undefined {
  if (!value) {
    return undefined
  }

  const parsed = value
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((item) => !Number.isNaN(item))

  return parsed.length > 0 ? parsed : undefined
}

// Comma-separated tokens that belong to `validValues`.
function parseCsvStrings<T extends string>(
  value: null | string,
  validValues: Set<T>,
): T[] | undefined {
  if (!value) {
    return undefined
  }

  const parsed = value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is T => validValues.has(item as T))

  return parsed.length > 0 ? parsed : undefined
}

// `true` or `false`. Any other text is left unset.
function parseOptionalBoolean(value: null | string): boolean | undefined {
  if (value === 'true') {
    return true
  }

  if (value === 'false') {
    return false
  }

  return undefined
}

// A number, or unset when the text is blank or not numeric.
function parseOptionalNumber(value: null | string): number | undefined {
  if (!value) {
    return undefined
  }

  const parsed = Number(value)

  return Number.isNaN(parsed) ? undefined : parsed
}

// A positive integer id, or unset when the text is blank or not one.
function parsePositiveId(value: null | string): number | undefined {
  const parsed = parseOptionalNumber(value)

  if (parsed == null || !Number.isSafeInteger(parsed) || parsed < 1) {
    return undefined
  }

  return parsed
}
