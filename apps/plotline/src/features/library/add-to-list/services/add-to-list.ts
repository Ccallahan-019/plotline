import { payloadFetch } from '@/lib/payload/payload-fetch'

import type { AddToListInput, AddToListResult } from '../../types/mutations'

import { refreshFlatrateProviderKeysAfterWrite } from '../../services/refresh-flatrate-provider-keys-after-write'
import { enrichAddToListInput } from './enrich-add-to-list-input'

/**
 * Adds catalog media to one watchlist for the current profile.
 *
 * TMDB references are filled from title details before the write. After the add
 * succeeds, that title's flatrate provider snapshot refresh is scheduled to run
 * after the response is sent. The add still succeeds when the snapshot cannot be
 * refreshed.
 *
 * @param clerkUserId - Clerk user id sent as the profile context
 * @param input - Watchlist target plus an existing media id or TMDB fields
 * @returns The library item, membership, and watchlist
 * @throws {PayloadClientError} When Payload rejects the add
 * @throws {Error} When a TMDB reference is present and TMDB is not configured
 */
export async function addToList(
  clerkUserId: string,
  input: AddToListInput,
): Promise<AddToListResult> {
  const enrichedInput = await enrichAddToListInput(input)
  const result = await payloadFetch<AddToListResult>('/api/library/add-to-list', {
    body: enrichedInput,
    clerkUserId,
    method: 'POST',
  })

  const { libraryItem } = result
  const { media } = libraryItem

  refreshFlatrateProviderKeysAfterWrite(clerkUserId, media)

  return result
}
