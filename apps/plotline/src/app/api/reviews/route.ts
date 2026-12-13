import { NextResponse } from 'next/server'

import { getReviews } from '@/features/library/services/get-reviews'
import { parseUpsertReviewBody } from '@/features/reviews/services/parse-review-write'
import { parseReviewsQuery } from '@/features/reviews/services/parse-reviews-query'
import { upsertReview } from '@/features/reviews/services/review-writes'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

export async function GET(request: Request) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  const parsed = parseReviewsQuery(new URL(request.url).searchParams)

  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const reviews = await getReviews(authResult.clerkUserId, parsed.value)

    return NextResponse.json(reviews)
  } catch (error) {
    return handlePayloadError(error)
  }
}

export async function PUT(request: Request) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  let body: unknown

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = parseUpsertReviewBody(body)

  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const result = await upsertReview(authResult.clerkUserId, parsed.value)

    return NextResponse.json(result)
  } catch (error) {
    return handlePayloadError(error)
  }
}
