import type { SearchFilters } from '@/features/search/types'

import { parseCertificationToken } from '@/features/search/services/certification-filter'

import type { LibraryItemSource } from '../constants'
import type { MediaFilters } from '../types'

import { getDefaultRuntimeRange, getDefaultYearRange } from '../constants'

export type PayloadLibraryFilters = {
  genreIds?: MediaFilters['genreIds']
  mediaTypes?: MediaFilters['mediaTypes']
  onWatchlist?: boolean
  providerIds?: MediaFilters['providerIds']
  ratingMax?: number
  ratingMin?: number
  runtimeMax?: number
  runtimeMin?: number
  sources?: LibraryItemSource[]
  statuses?: MediaFilters['statuses']
  watchlistIds?: number[]
  yearMax?: number
  yearMin?: number
}

// True when normalization still leaves a filter the grid should show as active.
export function hasActiveFilters(filters: MediaFilters): boolean {
  return Object.keys(normalizeMediaFilters(filters)).length > 0
}

/**
 * Drops empty lists, default ranges, and certification tokens that cannot be sent to discover.
 * Sorts list filters so Apply and query keys stay stable.
 * Non-empty keywords are kept in selection order so badges match what the user picked.
 *
 * @param filters - Draft or applied media filters
 * @returns Filters with only active, canonical values
 */
export function normalizeMediaFilters(filters: MediaFilters): MediaFilters {
  const { max: defaultYearMax, min: defaultYearMin } = getDefaultYearRange()
  const { max: defaultRuntimeMax, min: defaultRuntimeMin } = getDefaultRuntimeRange()
  const normalized: MediaFilters = {}

  if (filters.statuses?.length) {
    normalized.statuses = [...filters.statuses].sort()
  }

  if (filters.mediaTypes?.length) {
    normalized.mediaTypes = [...filters.mediaTypes].sort()
  }

  if (filters.sources?.length) {
    normalized.sources = [...filters.sources].sort()
  }

  if (filters.watchlistIds?.length) {
    normalized.watchlistIds = [...filters.watchlistIds].sort((left, right) => left - right)
  }

  if (filters.onWatchlist !== undefined) {
    normalized.onWatchlist = filters.onWatchlist
  }

  const certificationMax = parseCertificationToken(filters.certificationMax ?? null)
  const certificationMin = parseCertificationToken(filters.certificationMin ?? null)

  if (certificationMax !== undefined) {
    normalized.certificationMax = certificationMax
  }

  if (certificationMin !== undefined) {
    normalized.certificationMin = certificationMin
  }

  if (filters.genreIds?.length) {
    normalized.genreIds = [...filters.genreIds].sort((left, right) => left - right)
  }

  if (filters.keywords?.length) {
    normalized.keywords = [...filters.keywords]
  }

  if (filters.providerIds?.length) {
    normalized.providerIds = [...filters.providerIds].sort((left, right) => left - right)
  }

  if (filters.yearMin !== undefined && filters.yearMin !== defaultYearMin) {
    normalized.yearMin = filters.yearMin
  }

  if (filters.yearMax !== undefined && filters.yearMax !== defaultYearMax) {
    normalized.yearMax = filters.yearMax
  }

  if (filters.ratingMin !== undefined) {
    normalized.ratingMin = filters.ratingMin
  }

  if (filters.ratingMax !== undefined) {
    normalized.ratingMax = filters.ratingMax
  }

  if (filters.runtimeMin !== undefined && filters.runtimeMin !== defaultRuntimeMin) {
    normalized.runtimeMin = filters.runtimeMin
  }

  if (filters.runtimeMax !== undefined && filters.runtimeMax !== defaultRuntimeMax) {
    normalized.runtimeMax = filters.runtimeMax
  }

  return normalized
}

/**
 * Library filters the Payload query can apply.
 *
 * Status, media type, source, watchlist, genre, release year, rating, runtime,
 * and streaming providers are kept. Keywords and certifications belong to discover.
 *
 * @param filters - Draft or applied media filters
 * @returns The subset `getLibraryItems` turns into `where` clauses
 */
export function toPayloadLibraryFilters(filters: MediaFilters): PayloadLibraryFilters {
  const normalized = normalizeMediaFilters(filters)

  return {
    genreIds: normalized.genreIds,
    mediaTypes: normalized.mediaTypes,
    onWatchlist: normalized.onWatchlist,
    providerIds: normalized.providerIds,
    ratingMax: normalized.ratingMax,
    ratingMin: normalized.ratingMin,
    runtimeMax: normalized.runtimeMax,
    runtimeMin: normalized.runtimeMin,
    sources: normalized.sources,
    statuses: normalized.statuses,
    watchlistIds: normalized.watchlistIds,
    yearMax: normalized.yearMax,
    yearMin: normalized.yearMin,
  }
}

/**
 * Maps client media filters to the discover request shape.
 * Selected keywords become ids sorted ascending, so the browse query key is stable regardless of
 * selection order; names stay off the key and the request.
 *
 * @param filters - Client media filters, including keyword names
 * @returns Discover filters for the browse query key and `/api/tmdb/search`
 */
export function toTmdbDiscoverFilters(filters: MediaFilters): SearchFilters {
  const normalized = normalizeMediaFilters(filters)

  return {
    certificationMax: normalized.certificationMax,
    certificationMin: normalized.certificationMin,
    genreIds: normalized.genreIds,
    keywordIds: normalized.keywords
      ?.map((keyword) => keyword.id)
      .sort((left, right) => left - right),
    providerIds: normalized.providerIds,
    ratingMax: normalized.ratingMax,
    ratingMin: normalized.ratingMin,
    runtimeMax: normalized.runtimeMax,
    runtimeMin: normalized.runtimeMin,
    yearMax: normalized.yearMax,
    yearMin: normalized.yearMin,
  }
}
