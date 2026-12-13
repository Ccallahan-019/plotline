import { NextResponse } from 'next/server'

import {
  getWatchlistMembershipCounts,
  parseWatchlistMembershipCountIds,
} from '@/features/watchlists/services/get-watchlist-membership-counts'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

export async function GET(request: Request) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  const { searchParams } = new URL(request.url)
  const parsed = parseWatchlistMembershipCountIds(searchParams.get('libraryItemIds'))

  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const counts = await getWatchlistMembershipCounts(authResult.clerkUserId, parsed.ids)

    return NextResponse.json(counts)
  } catch (error) {
    return handlePayloadError(error)
  }
}
