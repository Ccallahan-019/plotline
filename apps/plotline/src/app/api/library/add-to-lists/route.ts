import { TmdbError } from '@plotline/shared/tmdb'
import { NextResponse } from 'next/server'

import { addTitlesToWatchlists } from '@/features/library/add-to-list/services/add-titles-to-watchlists'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

export async function POST(request: Request) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  try {
    const body = await request.json()
    const result = await addTitlesToWatchlists(authResult.clerkUserId, body)

    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof TmdbError) {
      return NextResponse.json(
        { error: "Couldn't load one of these titles from TMDB. Try again." },
        { status: 502 },
      )
    }

    return handlePayloadError(error)
  }
}
