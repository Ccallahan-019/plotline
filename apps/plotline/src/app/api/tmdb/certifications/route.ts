import { createTmdbClient } from '@plotline/shared/tmdb'
import { NextResponse } from 'next/server'

import type { TmdbMovieCertificationsResponse } from '@/features/search/types'

import { movieCertificationsForRegion } from '@/features/search/services/certification-filter'
import { getMovieCertificationList } from '@/features/search/services/get-movie-certification-list'
import { getProfileWatchRegion } from '@/features/search/services/get-profile-watch-region'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

export async function GET() {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  const accessToken = process.env.TMDB_READ_ACCESS_TOKEN

  if (!accessToken) {
    return NextResponse.json({ error: 'TMDB is not configured' }, { status: 503 })
  }

  try {
    const client = createTmdbClient(accessToken)
    const region = await getProfileWatchRegion(authResult.clerkUserId)
    const list = await getMovieCertificationList(client)
    const response: TmdbMovieCertificationsResponse = {
      certifications: movieCertificationsForRegion(list.certifications, region),
      region,
    }

    // The body follows the signed-in profile's region, so a shared cache must not store it.
    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    return handlePayloadError(error)
  }
}
