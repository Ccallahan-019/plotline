import { fetchJson } from '@/lib/api/fetch-json'

import {
  type AddTitlesToWatchlistsInput,
  type AddTitlesToWatchlistsResult,
  normalizeAddTitlesToWatchlistsResult,
} from './add-to-watchlists-sheet'

/**
 * Adds the selected titles to each checked watchlist in one request.
 *
 * `POST /api/library/add-to-lists` takes TMDB titles and watchlist ids. New
 * library rows are created on the server as planned, with no note.
 *
 * @param input - Titles and watchlist ids
 * @returns How many memberships were created or already present, plus watchlist slugs
 * @throws {FetchJsonError} When the request fails
 */
export async function postAddTitlesToWatchlists(
  input: AddTitlesToWatchlistsInput,
): Promise<AddTitlesToWatchlistsResult> {
  const result = await fetchJson<unknown>('/api/library/add-to-lists', {
    body: JSON.stringify(input),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  })

  return normalizeAddTitlesToWatchlistsResult(result)
}
