import { buildSearchParams } from '@/lib/api/build-search-params'
import { fetchJson } from '@/lib/api/fetch-json'

import {
  parseWatchlistMembershipCounts,
  type WatchlistMembershipCount,
} from './add-to-watchlists-sheet'

/**
 * Loads how many of the given library items are already on each watchlist.
 *
 * `GET /api/library/watchlist-membership-counts?libraryItemIds=1,2` returns
 * `{ watchlistId, count }` rows. Lists with no overlap can be omitted. An empty
 * id list skips the request. Titles that are not in the library are not sent.
 *
 * @param libraryItemIds - Profile library item ids, unique and sorted
 * @returns One count per watchlist the response includes
 * @throws {FetchJsonError} When the request fails
 * @throws {Error} When the response is not an array of counts
 */
export async function fetchWatchlistMembershipCounts(
  libraryItemIds: readonly number[],
): Promise<WatchlistMembershipCount[]> {
  if (libraryItemIds.length === 0) {
    return []
  }

  const body = await fetchJson<unknown>(
    `/api/library/watchlist-membership-counts${buildSearchParams({
      libraryItemIds: libraryItemIds.join(','),
    })}`,
  )

  return parseWatchlistMembershipCounts(body)
}
