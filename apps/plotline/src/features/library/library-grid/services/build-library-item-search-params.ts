import type { MediaStatus, MediaType } from '@plotline/shared/constants'

import { releaseDateBounds } from '@plotline/shared/catalog-filters'

import type { LibraryItemSource } from '@/features/media-grid/filters/constants'

import { DEFAULT_LIBRARY_SORT, type LibrarySort } from '@/features/library/library-grid/types'
import { appendInFilter, appendRangeFilter } from '@/lib/payload/append-in-filter'

import { resolveLibrarySort } from './resolve-library-sort'

export type BuildLibraryItemSearchParamsInput = {
  excludeLibraryItemIds?: number[]
  genreIds?: number[]
  libraryItemIds?: null | number[]
  mediaIds?: number[]
  mediaTypes?: MediaType[]
  page?: number
  pageSize?: number
  ratingMax?: number
  ratingMin?: number
  runtimeMax?: number
  runtimeMin?: number
  sort?: LibrarySort
  sources?: LibraryItemSource[]
  statuses?: MediaStatus[]
  yearMax?: number
  yearMin?: number
}

/**
 * Payload query string for one page of library items.
 *
 * Genre, release year, rating, and runtime are applied on the media relationship.
 * Streaming matches are catalog ids already resolved for the profile's watch
 * region, passed as `where[media][in]`. Year bounds are calendar dates from
 * `releaseDateBounds`.
 *
 * @param input - Page, sort, and the filters that survived normalization
 * @returns REST params, including `where` clauses for every active filter
 */
export function buildLibraryItemSearchParams({
  excludeLibraryItemIds,
  genreIds,
  libraryItemIds,
  mediaIds,
  mediaTypes,
  page = 1,
  pageSize = 24,
  ratingMax,
  ratingMin,
  runtimeMax,
  runtimeMin,
  sort,
  sources,
  statuses,
  yearMax,
  yearMin,
}: BuildLibraryItemSearchParamsInput): Record<string, number | string> {
  const searchParams: Record<string, number | string> = {
    depth: 1,
    limit: pageSize,
    page,
    sort: resolveLibrarySort(sort ?? DEFAULT_LIBRARY_SORT),
  }
  const { max: releaseDateMax, min: releaseDateMin } = releaseDateBounds(yearMin, yearMax)

  if (statuses?.length) {
    appendInFilter(searchParams, 'status', statuses)
  }

  if (mediaTypes?.length) {
    appendInFilter(searchParams, 'progress.type', mediaTypes)
  }

  if (sources?.length) {
    appendInFilter(searchParams, 'source', sources)
  }

  if (genreIds?.length) {
    appendInFilter(searchParams, 'media.genres.tmdbId', genreIds)
  }

  appendRangeFilter(searchParams, 'media.releaseDate', {
    max: releaseDateMax,
    min: releaseDateMin,
  })
  appendRangeFilter(searchParams, 'media.voteAverage', {
    max: ratingMax,
    min: ratingMin,
  })
  appendRangeFilter(searchParams, 'media.runtime', {
    max: runtimeMax,
    min: runtimeMin,
  })

  if (mediaIds?.length) {
    appendInFilter(searchParams, 'media', mediaIds)
  }

  if (libraryItemIds) {
    appendInFilter(searchParams, 'id', libraryItemIds)
  }

  if (excludeLibraryItemIds?.length) {
    appendNotInFilter(searchParams, 'id', excludeLibraryItemIds)
  }

  return searchParams
}

// `where[field][not_in]` for library items a watchlist filter leaves out.
function appendNotInFilter(
  params: Record<string, number | string>,
  field: string,
  values: Array<number | string>,
) {
  values.forEach((value, index) => {
    params[`where[${field}][not_in][${index}]`] = value
  })
}
