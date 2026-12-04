import 'server-only'

import type { LibraryItem } from '@plotline/payload-types'

import { after } from 'next/server'

import { ensureFlatrateProviderKeysForMedia } from './ensure-flatrate-provider-keys'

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
