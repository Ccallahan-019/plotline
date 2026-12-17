import { TmdbError } from '@plotline/shared/tmdb'
import { NextResponse } from 'next/server'

import {
  catalogUpsertTmdbError,
  parseCatalogMediaUpsertBody,
} from '@/features/reviews/services/parse-catalog-media-upsert'
import { upsertCatalogMedia } from '@/features/reviews/services/upsert-catalog-media'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

export async function POST(request: Request) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  const accessToken = process.env.TMDB_READ_ACCESS_TOKEN

  if (!accessToken) {
    return NextResponse.json({ error: 'TMDB is not configured' }, { status: 503 })
  }

  let body: unknown

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = parseCatalogMediaUpsertBody(body)

  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const media = await upsertCatalogMedia(authResult.clerkUserId, parsed.value)

    return NextResponse.json({ media })
  } catch (error) {
    if (error instanceof TmdbError) {
      const { status } = error
      const { error: message, status: httpStatus } = catalogUpsertTmdbError(status)

      return NextResponse.json({ error: message }, { status: httpStatus })
    }

    return handlePayloadError(error)
  }
}
