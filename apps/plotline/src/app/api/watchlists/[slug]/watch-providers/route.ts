import { NextResponse } from 'next/server'

import { getWatchlistWatchProviders } from '@/features/watchlists/detail/services/get-watchlist-watch-providers'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

type RouteContext = {
  params: Promise<{ slug: string }>
}

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  const { slug } = await context.params

  try {
    const providers = await getWatchlistWatchProviders(authResult.clerkUserId, slug)

    if (!providers) {
      return NextResponse.json({ error: 'Watchlist not found' }, { status: 404 })
    }

    return NextResponse.json(providers)
  } catch (error) {
    return handlePayloadError(error)
  }
}
