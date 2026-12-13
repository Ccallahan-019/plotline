import { MAX_ADD_TO_LISTS_MEMBERSHIPS, MAX_ADD_TO_LISTS_TITLES } from '@plotline/shared/constants'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import type { AddToListInput } from '../../types/mutations'

import { refreshFlatrateProviderKeysAfterBatchWrite } from '../../services/refresh-flatrate-provider-keys-after-write'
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
 * single add. After the batch succeeds, one task is scheduled to refresh the
 * resolved catalog rows' flatrate provider snapshots after the response is sent.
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

  refreshFlatrateProviderKeysAfterBatchWrite(clerkUserId, uniqueMediaIds(mediaIds))

  return result
}

// True when Payload will reject the batch for its size, so TMDB details are not needed.
function exceedsAddCaps(titleCount: number, watchlistIds: unknown): boolean {
  const watchlistCount = Array.isArray(watchlistIds) ? new Set(watchlistIds).size : 0

  return (
    titleCount > MAX_ADD_TO_LISTS_TITLES ||
    titleCount * watchlistCount > MAX_ADD_TO_LISTS_MEMBERSHIPS
  )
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
 * A body that is not a title list, or one past the title or membership cap, is
 * returned unchanged so Payload can reject it. Details are loaded a few titles at a time so one
 * batch does not send every TMDB request at once.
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

  if (!titles.every(isAddToListTitle) || exceedsAddCaps(titles.length, watchlistIds)) {
    return input
  }

  return {
    titles: await enrichTitles(titles),
    watchlistIds,
  }
}

// How many title-detail requests to run at once. A full batch is 100 titles.
const TITLE_DETAILS_CONCURRENCY = 4

// Loads TMDB details for each title, preserving order. The first failure rejects the batch.
async function enrichTitles(titles: readonly AddToListInput[]): Promise<AddToListInput[]> {
  const enriched: AddToListInput[] = []

  for (let index = 0; index < titles.length; index += TITLE_DETAILS_CONCURRENCY) {
    const batch = titles.slice(index, index + TITLE_DETAILS_CONCURRENCY)
    const details = await Promise.all(batch.map((title) => enrichAddToListInput(title)))

    enriched.push(...details)
  }

  return enriched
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
