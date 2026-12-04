import { useQuery } from '@tanstack/react-query'

import { watchlistQueryKeys } from '../../services/query-keys'
import {
  fetchWatchlistWatchProviders,
  providerKeysByMediaId,
} from '../services/fetch-watchlist-watch-providers'

// Mirrors the server's 24 hour snapshot TTL. That module is server-only, so the value is repeated.
const WATCH_PROVIDERS_STALE_TIME_MS = 24 * 60 * 60 * 1000

/**
 * Flatrate provider keys for the titles currently on a watchlist.
 *
 * The query runs only while a streaming filter is applied. It posts to
 * `/api/watchlists/[slug]/watch-providers`, which refreshes stale snapshots and
 * returns keys by media id. Membership ids are part of the query key, so a list
 * that gained or lost a title does not reuse a snapshot that omits that title.
 * A result is reused for 24 hours, matching the server snapshot TTL, and does not
 * refetch on window focus. The request is skipped when `enabled` is false or the slug is empty.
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
    // The request refreshes TMDB snapshots server-side, which is slow work. Snapshots
    // are only re-fetched after 24 hours, so reuse the result for that long instead of
    // redoing it on every mount or window focus.
    refetchOnWindowFocus: false,
    staleTime: WATCH_PROVIDERS_STALE_TIME_MS,
  })
}
