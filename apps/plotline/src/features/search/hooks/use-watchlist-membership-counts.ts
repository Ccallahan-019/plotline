'use client'

import { MAX_ADD_TO_LISTS_TITLES } from '@plotline/shared/constants'
import { useQuery } from '@tanstack/react-query'

import { watchlistOverlapCounts } from '../services/add-to-watchlists-sheet'
import { fetchWatchlistMembershipCounts } from '../services/fetch-watchlist-membership-counts'
import { searchQueryKeys } from '../services/query-keys'

type UseWatchlistMembershipCountsOptions = {
  enabled?: boolean
}

/**
 * Counts how many of the given library items are already on each watchlist.
 *
 * The query stays off until `enabled` is true and at least one id is present.
 * It also stays off past the title cap, which the count route rejects.
 * Titles that are not in the library are omitted by the caller, so they count
 * as on no list. Cached per sorted id list, and marked stale by any write that
 * invalidates `watchlist-memberships`.
 *
 * @param libraryItemIds - Profile library item ids, unique and sorted
 * @param options.enabled - When `false`, the query does not run
 * @returns The React Query result. `data` is a map of watchlist id to overlap count
 */
export function useWatchlistMembershipCounts(
  libraryItemIds: readonly number[],
  options?: UseWatchlistMembershipCountsOptions,
) {
  const enabled =
    (options?.enabled ?? true) &&
    libraryItemIds.length > 0 &&
    libraryItemIds.length <= MAX_ADD_TO_LISTS_TITLES

  return useQuery({
    enabled,
    queryFn: () => fetchWatchlistMembershipCounts(libraryItemIds),
    queryKey: searchQueryKeys.watchlistMembershipCounts(libraryItemIds),
    select: watchlistOverlapCounts,
  })
}
