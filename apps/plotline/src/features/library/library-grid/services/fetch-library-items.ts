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
 * The signed-in user's library row for one catalog media id.
 *
 * One row, so a library larger than the lookup page still returns this title.
 * The lookup page sorts undated rows first and stops at 1,000.
 *
 * @param mediaId - Payload media id
 * @returns The library item, or `null` when the title is not in the library
 * @throws {FetchJsonError} When the library request fails
 */
export function fetchLibraryItemByMediaId(mediaId: number): Promise<LibraryItem | null> {
  return fetchLibraryItems({ mediaId, page: 1, pageSize: 1 }).then((result) => {
    const { docs } = result

    return docs[0] ?? null
  })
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
      mediaId: query.mediaId,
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
