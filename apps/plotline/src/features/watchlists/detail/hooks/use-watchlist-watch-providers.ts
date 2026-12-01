import { useQuery } from '@tanstack/react-query'

import { watchlistQueryKeys } from '../../services/query-keys'
import {
  fetchWatchlistWatchProviders,
  providerKeysByMediaId,
} from '../services/fetch-watchlist-watch-providers'

/**
 * Flatrate provider keys for the titles currently on a watchlist.
 *
 * The query runs only while a streaming filter is applied. It posts to
 * `/api/watchlists/[slug]/watch-providers`, which refreshes stale snapshots and
 * returns keys by media id. Membership ids are part of the query key, so a list
 * that gained or lost a title does not reuse a snapshot that omits that title.
 * The request is skipped when `enabled` is false or the slug is empty.
 *
 * @param slug - Watchlist slug
 * @param membershipIds - Membership ids on the list. Order does not change the key
 * @param enabled - When false, the query does not run
 * @returns A React Query result whose data is a map of media id to `REGION:id` keys
 */
export function useWatchlistWatchProviders(
  slug: string,
  membershipIds: readonly number[],
  enabled: boolean,
) {
  const membershipIdKey = [...membershipIds].sort((left, right) => left - right)

  return useQuery({
    enabled: enabled && slug.length > 0,
    queryFn: async () => {
      const providers = await fetchWatchlistWatchProviders(slug)

      return providerKeysByMediaId(providers.keysByMediaId)
    },
    queryKey: watchlistQueryKeys.watchProviders(slug, membershipIdKey),
  })
}
