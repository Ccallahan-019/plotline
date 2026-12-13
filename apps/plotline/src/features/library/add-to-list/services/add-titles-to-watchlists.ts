import { payloadFetch } from '@/lib/payload/payload-fetch'

import type { AddToListInput } from '../../types/mutations'

import { refreshFlatrateProviderKeysAfterWrite } from '../../services/refresh-flatrate-provider-keys-after-write'
import { enrichAddToListInput } from './enrich-add-to-list-input'

export type AddTitlesToWatchlistsPayloadResult = {
  alreadyPresent: number
  created: number
  mediaIds?: number[]
  watchlistSlugs: string[]
}

type AddTitlesRequest = {
  titles?: unknown
  watchlistIds?: unknown
}

/**
 * Adds many titles to many watchlists in one Payload request.
 *
 * TMDB references are filled from title details before the write, matching a
 * single add. After the batch succeeds, each resolved catalog row's flatrate
 * provider snapshot refresh is scheduled to run after the response is sent.
 * The add still succeeds when a snapshot cannot be refreshed. A body Payload
 * should reject is forwarded as-is so the endpoint returns the 400.
 *
 * @param clerkUserId - Clerk user id sent as the profile context
 * @param input - TMDB titles and watchlist ids
 * @returns How many memberships were created or already present, plus watchlist slugs and media ids
 * @throws {PayloadClientError} When Payload rejects the batch
 * @throws {Error} When a TMDB reference is present and TMDB is not configured
 */
export async function addTitlesToWatchlists(
  clerkUserId: string,
  input: unknown,
): Promise<AddTitlesToWatchlistsPayloadResult> {
  const body = await toAddTitlesRequestBody(input)
  const result = await payloadFetch<AddTitlesToWatchlistsPayloadResult>(
    '/api/library/add-to-lists',
    {
      body,
      clerkUserId,
      method: 'POST',
    },
  )
  const { mediaIds } = result

  for (const mediaId of uniqueMediaIds(mediaIds)) {
    refreshFlatrateProviderKeysAfterWrite(clerkUserId, mediaId)
  }

  return result
}

// True when the JSON has a titles array that can be enriched or forwarded.
function isAddTitlesRequest(value: unknown): value is { titles: unknown[] } & AddTitlesRequest {
  return (
    typeof value === 'object' && value !== null && Array.isArray((value as AddTitlesRequest).titles)
  )
}

// True when the value can be passed to `enrichAddToListInput`.
function isAddToListTitle(value: unknown): value is AddToListInput {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Fills TMDB titles before the batch write.
 *
 * A body that is not a title list is returned unchanged.
 *
 * @param input - Request JSON
 * @returns The Payload body
 * @throws {Error} When a TMDB reference is present and TMDB is not configured
 */
async function toAddTitlesRequestBody(input: unknown): Promise<unknown> {
  if (!isAddTitlesRequest(input)) {
    return input
  }

  const { titles, watchlistIds } = input

  if (!titles.every(isAddToListTitle)) {
    return input
  }

  return {
    titles: await Promise.all(titles.map((title) => enrichAddToListInput(title))),
    watchlistIds,
  }
}

// Positive media ids, each once, in first-seen order.
function uniqueMediaIds(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return []
  }

  const ids: number[] = []
  const seen = new Set<number>()

  for (const id of value) {
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1 || seen.has(id)) {
      continue
    }

    seen.add(id)
    ids.push(id)
  }

  return ids
}
