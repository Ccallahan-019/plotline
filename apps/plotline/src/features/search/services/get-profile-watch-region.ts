import type { Profile } from '@plotline/payload-types'

import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'
import { DEFAULT_WATCH_REGION, resolveProfileWatchRegion } from '@/utils/watch-region'

/**
 * Watch region stored on the signed-in profile, falling back to `US` on any failure.
 *
 * Discover, certifications, watch-provider lists and the title page only use the
 * region to pick display data, so a failed profile read should not break them. A
 * profile with no region also resolves to `US`. Callers that build keys to match
 * stored data should use `getProfileWatchRegionStrict` instead.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns ISO region code TMDB uses, such as `US` or `GB`
 */
export async function getProfileWatchRegion(clerkUserId: string): Promise<string> {
  try {
    return await getProfileWatchRegionStrict(clerkUserId)
  } catch {
    return DEFAULT_WATCH_REGION
  }
}

/**
 * Watch region stored on the signed-in profile. A failed profile read is thrown.
 *
 * A profile with no region still resolves to `US`. Use this where a wrong region
 * would silently return wrong data, such as matching `REGION:id` provider keys, so
 * the caller does not search another country's keys.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns ISO region code TMDB uses, such as `US` or `GB`
 * @throws When the profile request fails
 */
export async function getProfileWatchRegionStrict(clerkUserId: string): Promise<string> {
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
