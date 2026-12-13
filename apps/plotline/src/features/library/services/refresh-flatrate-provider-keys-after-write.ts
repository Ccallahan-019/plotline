import 'server-only'

import type { LibraryItem } from '@plotline/payload-types'

import { after } from 'next/server'

import {
  ensureFlatrateProviderKeysForMedia,
  ensureFlatrateProviderKeysForMediaIds,
} from './ensure-flatrate-provider-keys'

/**
 * Schedules one snapshot refresh for every title a batch write touched.
 *
 * A single task works through the ids a few at a time, so a large batch does not
 * call TMDB for every title at once. A failed snapshot is logged and does not
 * fail the write.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param mediaIds - Unique catalog ids. An empty list schedules nothing
 */
export function refreshFlatrateProviderKeysAfterBatchWrite(
  clerkUserId: string,
  mediaIds: readonly number[],
): void {
  if (mediaIds.length === 0) {
    return
  }

  after(() => ensureFlatrateProviderKeysForMediaIds(clerkUserId, mediaIds))
}

/**
 * Schedules a flatrate snapshot refresh to run after the response is sent.
 *
 * The library write returns first. The refresh still runs to completion. A failed
 * snapshot is logged inside the refresh and does not fail the write.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param media - Library item media relation, either an id or the catalog row
 */
export function refreshFlatrateProviderKeysAfterWrite(
  clerkUserId: string,
  media: LibraryItem['media'],
): void {
  after(() => ensureFlatrateProviderKeysForMedia(clerkUserId, media))
}
