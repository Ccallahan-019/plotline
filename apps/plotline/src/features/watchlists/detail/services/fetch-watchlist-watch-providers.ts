import { fetchJson } from '@/lib/api/fetch-json'

import type { WatchlistWatchProviders } from '../types'

const MEDIA_ID_KEY = /^\d+$/

/**
 * Asks the server to refresh flatrate snapshots for one watchlist and return the keys.
 *
 * @param slug - Watchlist slug
 * @returns Keys by media id after the refresh. A TMDB or write failure rejects
 */
export function fetchWatchlistWatchProviders(slug: string): Promise<WatchlistWatchProviders> {
  return fetchJson<WatchlistWatchProviders>(watchlistWatchProvidersPath(slug), {
    method: 'POST',
  })
}

/**
 * Media id to flatrate keys from a watch-providers response.
 *
 * JSON object keys arrive as strings. Non-numeric keys are dropped. A null list
 * is an empty snapshot for that title, which does not match a streaming filter.
 *
 * @param keysByMediaId - Response map of media id to `REGION:id` keys
 * @returns The same pairs keyed by numeric media id
 */
export function providerKeysByMediaId(
  keysByMediaId: Readonly<Record<string, null | readonly string[] | undefined>>,
): Map<number, readonly string[]> {
  const keysById = new Map<number, readonly string[]>()

  for (const [mediaId, keys] of Object.entries(keysByMediaId)) {
    if (!MEDIA_ID_KEY.test(mediaId)) {
      continue
    }

    keysById.set(Number(mediaId), keys ?? [])
  }

  return keysById
}

// BFF path that refreshes and returns flatrate keys for one watchlist.
function watchlistWatchProvidersPath(slug: string): string {
  return `/api/watchlists/${encodeURIComponent(slug)}/watch-providers`
}
