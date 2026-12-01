import type { Profile } from '@plotline/payload-types'

import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'
import { resolveProfileWatchRegion } from '@/utils/watch-region'

/**
 * Watch region stored on the signed-in profile.
 *
 * A profile with no region still resolves to `US`. A failed profile read is thrown
 * so callers do not search another country's provider keys.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns ISO region code TMDB uses, such as `US` or `GB`
 * @throws When the profile request fails
 */
export async function getProfileWatchRegion(clerkUserId: string): Promise<string> {
  const result = await payloadFetch<PayloadPaginatedDocs<Profile>>('/api/profiles', {
    clerkUserId,
    method: 'GET',
    searchParams: {
      depth: 0,
      limit: 1,
      'where[clerkUserId][equals]': clerkUserId,
    },
  })
  const profile = result.docs[0]

  return resolveProfileWatchRegion(profile?.preferences?.region)
}
