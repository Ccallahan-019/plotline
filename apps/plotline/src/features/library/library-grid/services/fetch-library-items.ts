import type { LibraryItem } from '@plotline/payload-types'

import { toPayloadLibraryFilters } from '@/features/media-grid/filters/services/normalize-filters'
import { buildSearchParams } from '@/lib/api/build-search-params'
import { fetchJson } from '@/lib/api/fetch-json'

import type { LibraryItemsQuery, LibraryItemsResponse } from '../types'

// Every library row the lookup cache can hold. The BFF page size caps this at 1,000.
export function fetchAllLibraryItems(): Promise<LibraryItem[]> {
  return fetchLibraryItems({
    page: 1,
    pageSize: 1000,
  }).then((result) => result.docs)
}

/**
 * Loads one library page from the BFF.
 *
 * Genre, year, rating, runtime, and provider ids travel with the same query
 * names `parseLibraryItemsQuery` reads.
 *
 * @param query - Page, sort, and filters
 * @returns The library page
 */
export function fetchLibraryItems(query: LibraryItemsQuery = {}): Promise<LibraryItemsResponse> {
  const payloadFilters = toPayloadLibraryFilters(query.filters ?? {})

  return fetchJson<LibraryItemsResponse>(
    `/api/library-items${buildSearchParams({
      genreIds: payloadFilters.genreIds?.join(','),
      mediaTypes: payloadFilters.mediaTypes?.join(','),
      onWatchlist:
        payloadFilters.onWatchlist === undefined ? undefined : String(payloadFilters.onWatchlist),
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 24,
      providerIds: payloadFilters.providerIds?.join(','),
      ratingMax: payloadFilters.ratingMax,
      ratingMin: payloadFilters.ratingMin,
      runtimeMax: payloadFilters.runtimeMax,
      runtimeMin: payloadFilters.runtimeMin,
      sort: query.sort,
      sources: payloadFilters.sources?.join(','),
      statuses: payloadFilters.statuses?.join(','),
      watchlistIds: payloadFilters.watchlistIds?.join(','),
      yearMax: payloadFilters.yearMax,
      yearMin: payloadFilters.yearMin,
    })}`,
  )
}
