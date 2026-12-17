import type { LibraryItem } from '@plotline/payload-types'

import { flatrateProviderKey } from '@plotline/shared/catalog-filters'

import type { FlatrateProviderMediaRow } from '@/features/library/services/ensure-flatrate-provider-keys'
import type { MediaFilters } from '@/features/media-grid/filters/types'

import { refreshFlatrateProviderKeys } from '@/features/library/services/ensure-flatrate-provider-keys'
import { toPayloadLibraryFilters } from '@/features/media-grid/filters/services/normalize-filters'
import { getProfileWatchRegionStrict } from '@/features/search/services/get-profile-watch-region'
import { appendInFilter } from '@/lib/payload/append-in-filter'
import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

import { DEFAULT_LIBRARY_SORT, type LibrarySort } from '../types'
import {
  buildLibraryItemSearchParams,
  type BuildLibraryItemSearchParamsInput,
} from './build-library-item-search-params'
import {
  getLibraryItemIdsForWatchlistFilter,
  type WatchlistFilterIdsResult,
} from './get-library-item-ids-for-watchlist-filter'
import { sliceLibraryItemPage, sortLibraryItems } from './library-item-page'

export type LibraryItemQuery = {
  filters?: MediaFilters
  page?: number
  pageSize?: number
  sort?: LibrarySort
}

export type LibraryItemsResult = {
  docs: LibraryItem[]
  limit: number
  page: number
  totalDocs: number
  totalPages: number
}

const EMPTY_LIBRARY_ITEMS_RESULT: LibraryItemsResult = {
  docs: [],
  limit: 24,
  page: 1,
  totalDocs: 0,
  totalPages: 1,
}

/**
 * Ids or rows read on one Payload GET while a streaming filter is applied.
 *
 * Each `where[id][in]` or `where[media][in]` list stays at this size. A longer
 * catalog-id list can exceed proxy URL limits, so a larger match is queried in
 * chunks and paged here.
 */
const LIBRARY_PROVIDER_QUERY_PAGE_SIZE = 100

/**
 * Library rows per GET while the provider refresh walks the whole library.
 *
 * This walk has no `where` list, so it is not bound by URL length. It matches the
 * 1,000-row lookup cap, so a library of that size is read in one request instead of
 * ten on every filtered page.
 */
const LIBRARY_PROVIDER_REFRESH_PAGE_SIZE = 1000

type CatalogMediaSnapshot = {
  id: number
  mediaType: FlatrateProviderMediaRow['mediaType']
  tmdbId: number
  watchProvidersSyncedAt?: null | string
}

/**
 * First 1,000 library rows for lookups that do not page.
 *
 * A streaming filter does not use this cap. It refreshes every page, then queries.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns Library items from the first page of 1,000
 */
export async function getAllLibraryItems(clerkUserId: string): Promise<LibraryItem[]> {
  const result = await getLibraryItems(clerkUserId, undefined, {
    page: 1,
    pageSize: 1000,
  })

  return result.docs
}

/**
 * One page of the signed-in profile's library.
 *
 * Genre, release year, rating, and runtime become `where` clauses on the media
 * relationship. An include watchlist with no matching titles returns an empty page
 * without loading provider keys or the watch region. Otherwise a streaming filter
 * refreshes flatrate snapshots for the whole library, including rows whose media
 * relation is only an id, then finds catalog ids whose keys match the profile's
 * watch region. Those ids constrain the page with `where[media][in]`. A match
 * larger than one query page is loaded in chunks and paged here, so the id list is
 * not written onto a single GET. Filtering the hasMany text field through the
 * library-item relationship aliases `media` and still joins `media_texts` on the
 * unaliased table, which Postgres rejects. When the watchlist filter is absent,
 * excludes titles, or has matching ids, a failed profile read, a missing catalog
 * row, or TMDB not being configured rejects the call. A single title whose provider
 * fetch or snapshot write fails is logged and skipped, so it keeps its stored keys
 * instead of failing the page.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param filters - Library filters from the grid. Discover-only fields are ignored
 * @param pagination - Page, page size, and sort. Defaults to page 1 and 24 rows. `mediaId` limits the page to that catalog row, including when a streaming filter is also set
 * @returns The Payload page, or an empty page when a watchlist or streaming filter matches nothing
 * @throws When the library query fails, or when a streaming filter still applies and
 * the profile region cannot be loaded, a catalog row is missing, or TMDB is not configured
 */
export async function getLibraryItems(
  clerkUserId: string,
  filters?: MediaFilters,
  pagination?: { mediaId?: number; page?: number; pageSize?: number; sort?: LibrarySort },
): Promise<LibraryItemsResult> {
  const payloadFilters = toPayloadLibraryFilters(filters ?? {})
  const {
    genreIds,
    mediaTypes,
    onWatchlist,
    providerIds,
    ratingMax,
    ratingMin,
    runtimeMax,
    runtimeMin,
    sources,
    statuses,
    watchlistIds,
    yearMax,
    yearMin,
  } = payloadFilters
  const mediaId = pagination?.mediaId
  const page = pagination?.page ?? 1
  const pageSize = pagination?.pageSize ?? 24
  const sort = pagination?.sort ?? DEFAULT_LIBRARY_SORT
  const hasProviderFilter = providerIds != null && providerIds.length > 0
  // An empty include watchlist is an empty page even when streaming refresh cannot
  // run, so resolve that filter before region lookup or provider refresh.
  const watchlistFilter = await getLibraryItemIdsForWatchlistFilter(clerkUserId, {
    onWatchlist,
    watchlistIds,
  })

  if (isEmptyIncludeWatchlist(watchlistFilter)) {
    return {
      ...EMPTY_LIBRARY_ITEMS_RESULT,
      limit: pageSize,
      page,
    }
  }

  const providerRegionPromise = hasProviderFilter
    ? getProfileWatchRegionStrict(clerkUserId)
    : Promise.resolve(undefined)
  const refreshPromise = hasProviderFilter
    ? refreshLibraryFlatrateProviderKeys(clerkUserId)
    : Promise.resolve<FlatrateProviderMediaRow[]>([])
  const [providerRegion, refreshedRows] = await Promise.all([providerRegionPromise, refreshPromise])

  const selectedProviderIds = providerIds ?? []
  const searchInput: BuildLibraryItemSearchParamsInput = {
    excludeLibraryItemIds: watchlistFilter?.exclude ? watchlistFilter.libraryItemIds : undefined,
    genreIds,
    libraryItemIds:
      watchlistFilter && !watchlistFilter.exclude ? watchlistFilter.libraryItemIds : undefined,
    mediaTypes,
    page,
    pageSize,
    ratingMax,
    ratingMin,
    runtimeMax,
    runtimeMin,
    sort,
    sources,
    statuses,
    yearMax,
    yearMin,
    ...(mediaId != null ? { mediaIds: [mediaId] } : {}),
  }

  if (selectedProviderIds.length === 0) {
    return queryLibraryItems(clerkUserId, searchInput)
  }

  if (providerRegion == null) {
    throw new Error('Profile watch region is unavailable')
  }

  const matchedMediaIds = await listMediaIdsMatchingFlatrateKeys(
    clerkUserId,
    refreshedRows.map((row) => row.id),
    selectedProviderIds.map((providerId) => flatrateProviderKey(providerRegion, providerId)),
  )
  const mediaIds =
    mediaId == null ? matchedMediaIds : matchedMediaIds.filter((id) => id === mediaId)

  if (mediaIds.length === 0) {
    return {
      ...EMPTY_LIBRARY_ITEMS_RESULT,
      limit: pageSize,
      page,
    }
  }

  return queryLibraryItems(clerkUserId, {
    ...searchInput,
    mediaIds,
  })
}

// Splits ids so each Payload GET stays within one page and a short query string.
function chunkNumbers(values: readonly number[], size: number): number[][] {
  const chunks: number[][] = []

  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size))
  }

  return chunks
}

/**
 * Catalog fields the provider refresh reads from a populated library row.
 *
 * A depth-1 library row carries the tmdb id, media type, and snapshot time.
 * When media is still an id, those fields are not on the row.
 *
 * @param item - Library item from a depth-1 query
 * @returns The catalog row, or `null` when media is only an id
 */
function flatrateProviderMediaRow(item: LibraryItem): FlatrateProviderMediaRow | null {
  const { media } = item

  if (typeof media === 'number') {
    return null
  }

  const { id, mediaType, tmdbId, watchProvidersSyncedAt } = media

  return { id, mediaType, tmdbId, watchProvidersSyncedAt }
}

/**
 * Catalog snapshot fields from a media document.
 *
 * @param media - Media row loaded by id
 * @returns The fields the provider refresh checks
 */
function flatrateProviderMediaRowFromSnapshot(
  media: CatalogMediaSnapshot,
): FlatrateProviderMediaRow {
  const { id, mediaType, tmdbId, watchProvidersSyncedAt } = media

  return { id, mediaType, tmdbId, watchProvidersSyncedAt }
}

// True when an include watchlist has no memberships, so the library page is empty.
function isEmptyIncludeWatchlist(watchlistFilter: null | WatchlistFilterIdsResult): boolean {
  if (watchlistFilter == null) {
    return false
  }

  const { exclude, libraryItemIds } = watchlistFilter

  return !exclude && libraryItemIds.length === 0
}

/**
 * Library rows for one streaming match, read in short id chunks.
 *
 * Each request carries at most one query page of catalog ids plus the other
 * filters. Pages inside a chunk are concatenated. The caller sorts the combined
 * rows, because each chunk is ordered on its own.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param input - Filters and the full catalog-id match. `mediaIds` is required
 * @returns Every library row in those chunks, before the grid page is sliced
 * @throws When a library query fails
 */
async function listLibraryItemsForMediaIds(
  clerkUserId: string,
  input: { mediaIds: number[] } & BuildLibraryItemSearchParamsInput,
): Promise<LibraryItem[]> {
  const { mediaIds } = input
  const items: LibraryItem[] = []

  for (const idChunk of chunkNumbers(mediaIds, LIBRARY_PROVIDER_QUERY_PAGE_SIZE)) {
    let page = 1

    while (true) {
      const searchParams = buildLibraryItemSearchParams({
        ...input,
        mediaIds: idChunk,
        page,
        pageSize: LIBRARY_PROVIDER_QUERY_PAGE_SIZE,
      })
      const result = await payloadFetch<PayloadPaginatedDocs<LibraryItem>>('/api/library-items', {
        clerkUserId,
        method: 'GET',
        searchParams,
      })
      const { docs, hasNextPage, totalPages } = result

      items.push(...docs)

      if (!hasNextPage || docs.length === 0 || page >= totalPages) {
        break
      }

      page += 1
    }
  }

  return items
}

/**
 * Every catalog row on the signed-in profile's library.
 *
 * Pages until Payload reports no further page. The requested grid page and the
 * 1,000-row lookup cap are not used here. A relation that is still an id is loaded
 * from the media collection so that title is refreshed and can match.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns Media rows the provider snapshot refresh can check
 * @throws When a catalog id on a library row is missing
 */
async function listLibraryMediaForProviderRefresh(
  clerkUserId: string,
): Promise<FlatrateProviderMediaRow[]> {
  const rows: FlatrateProviderMediaRow[] = []
  const unresolvedMediaIds: number[] = []
  let page = 1

  while (true) {
    const result = await payloadFetch<PayloadPaginatedDocs<LibraryItem>>('/api/library-items', {
      clerkUserId,
      method: 'GET',
      searchParams: {
        depth: 1,
        limit: LIBRARY_PROVIDER_REFRESH_PAGE_SIZE,
        page,
      },
    })
    const { docs, hasNextPage, totalPages } = result

    for (const item of docs) {
      const row = flatrateProviderMediaRow(item)

      if (row != null) {
        rows.push(row)
        continue
      }

      const mediaId = numericLibraryMediaId(item)

      if (mediaId != null) {
        unresolvedMediaIds.push(mediaId)
      }
    }

    if (!hasNextPage || docs.length === 0 || page >= totalPages) {
      break
    }

    page += 1
  }

  const loaded = await loadFlatrateProviderMediaRows(clerkUserId, uniqueNumbers(unresolvedMediaIds))

  return [...rows, ...loaded]
}

/**
 * Catalog ids among `mediaIds` whose flatrate snapshot contains a selected key.
 *
 * Queried on the media collection. A library-item `where` on
 * `media.flatrateProviderKeys` joins `media_texts` through an aliased media row
 * while the join still names `media`, and Postgres rejects that query.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param mediaIds - Every catalog id in this library, populated or loaded by id
 * @param providerKeys - `REGION:id` keys for the profile's watch region
 * @returns Catalog ids that have at least one selected key
 */
async function listMediaIdsMatchingFlatrateKeys(
  clerkUserId: string,
  mediaIds: readonly number[],
  providerKeys: readonly string[],
): Promise<number[]> {
  if (mediaIds.length === 0 || providerKeys.length === 0) {
    return []
  }

  const matches: number[] = []

  for (const idChunk of chunkNumbers(mediaIds, LIBRARY_PROVIDER_QUERY_PAGE_SIZE)) {
    let page = 1

    while (true) {
      const searchParams: Record<string, number | string> = {
        depth: 0,
        limit: LIBRARY_PROVIDER_QUERY_PAGE_SIZE,
        page,
      }

      appendInFilter(searchParams, 'id', idChunk)
      appendInFilter(searchParams, 'flatrateProviderKeys', providerKeys)

      const result = await payloadFetch<PayloadPaginatedDocs<{ id: number }>>('/api/media', {
        clerkUserId,
        method: 'GET',
        searchParams,
      })
      const { docs, hasNextPage, totalPages } = result

      for (const doc of docs) {
        const { id } = doc

        matches.push(id)
      }

      if (!hasNextPage || docs.length === 0 || page >= totalPages) {
        break
      }

      page += 1
    }
  }

  return matches
}

/**
 * Loads catalog rows for library relations that were only ids.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param mediaIds - Catalog ids missing from the depth-1 library rows
 * @returns Rows in `mediaIds` order
 * @throws When Payload does not return one of the ids
 */
async function loadFlatrateProviderMediaRows(
  clerkUserId: string,
  mediaIds: readonly number[],
): Promise<FlatrateProviderMediaRow[]> {
  if (mediaIds.length === 0) {
    return []
  }

  const rowsById = new Map<number, FlatrateProviderMediaRow>()

  for (const idChunk of chunkNumbers(mediaIds, LIBRARY_PROVIDER_QUERY_PAGE_SIZE)) {
    let page = 1

    while (true) {
      const searchParams: Record<string, number | string> = {
        depth: 0,
        limit: LIBRARY_PROVIDER_QUERY_PAGE_SIZE,
        page,
      }

      appendInFilter(searchParams, 'id', idChunk)

      const result = await payloadFetch<PayloadPaginatedDocs<CatalogMediaSnapshot>>('/api/media', {
        clerkUserId,
        method: 'GET',
        searchParams,
      })
      const { docs, hasNextPage, totalPages } = result

      for (const doc of docs) {
        const row = flatrateProviderMediaRowFromSnapshot(doc)

        rowsById.set(row.id, row)
      }

      if (!hasNextPage || docs.length === 0 || page >= totalPages) {
        break
      }

      page += 1
    }
  }

  const rows: FlatrateProviderMediaRow[] = []

  for (const mediaId of mediaIds) {
    const row = rowsById.get(mediaId)

    if (row == null) {
      throw new Error(`Media ${mediaId} was not found`)
    }

    rows.push(row)
  }

  return rows
}

// Catalog id when the library row did not populate the media relation.
function numericLibraryMediaId(item: LibraryItem): null | number {
  const { media } = item

  return typeof media === 'number' ? media : null
}

/**
 * One library page, or every match when the streaming id list does not fit on one GET.
 *
 * A short `where[media][in]` list is paged by Payload. A longer list is loaded in
 * chunks of one query page, ordered here, then sliced to
 * the requested page. The grid still receives one page.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param input - Page, sort, and the filters that survived normalization
 * @returns The requested page of library items
 * @throws When a library query fails
 */
async function queryLibraryItems(
  clerkUserId: string,
  input: BuildLibraryItemSearchParamsInput,
): Promise<LibraryItemsResult> {
  const { mediaIds, page = 1, pageSize = 24, sort = DEFAULT_LIBRARY_SORT } = input

  if (mediaIds != null && mediaIds.length > LIBRARY_PROVIDER_QUERY_PAGE_SIZE) {
    const matches = await listLibraryItemsForMediaIds(clerkUserId, {
      ...input,
      mediaIds,
    })

    return sliceLibraryItemPage(sortLibraryItems(matches, sort), page, pageSize)
  }

  const result = await payloadFetch<PayloadPaginatedDocs<LibraryItem>>('/api/library-items', {
    clerkUserId,
    method: 'GET',
    searchParams: buildLibraryItemSearchParams(input),
  })
  const { docs, limit, page: resultPage, totalDocs, totalPages } = result

  return {
    docs,
    limit,
    page: resultPage,
    totalDocs,
    totalPages,
  }
}

/**
 * Refreshes flatrate snapshots for every title in the profile's library.
 *
 * The filtered page is queried after this settles. The returned rows are the
 * catalog ids the streaming match searches, so the library is not walked twice.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns Catalog rows whose snapshots were checked, including rows loaded by id
 * @throws When the library or a catalog row cannot be loaded, or TMDB is not configured.
 * A single title whose provider fetch or write fails is logged and skipped
 */
async function refreshLibraryFlatrateProviderKeys(
  clerkUserId: string,
): Promise<FlatrateProviderMediaRow[]> {
  const rows = await listLibraryMediaForProviderRefresh(clerkUserId)

  const failures = await refreshFlatrateProviderKeys(clerkUserId, rows)

  // A title TMDB cannot answer for keeps whatever keys it already has. It must not
  // take the whole filtered page down with it.
  for (const failure of failures) {
    console.error('Flatrate provider refresh failed for a library title', failure)
  }

  return rows
}

// First occurrence of each id, so a repeated relation is loaded once.
function uniqueNumbers(values: readonly number[]): number[] {
  return [...new Set(values)]
}
