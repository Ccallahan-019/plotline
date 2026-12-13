import { NextResponse } from 'next/server'

import {
  parseReviewRouteId,
  parseUpdateReviewBody,
} from '@/features/reviews/services/parse-review-write'
import { deleteReview, updateReview } from '@/features/reviews/services/review-writes'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  const { id } = await context.params
  const reviewId = parseReviewRouteId(id)

  if (!reviewId.ok) {
    return NextResponse.json({ error: reviewId.error }, { status: 400 })
  }

  try {
    const result = await deleteReview(authResult.clerkUserId, reviewId.value)

    return NextResponse.json(result)
  } catch (error) {
    return handlePayloadError(error)
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  const { id } = await context.params
  const reviewId = parseReviewRouteId(id)

  if (!reviewId.ok) {
    return NextResponse.json({ error: reviewId.error }, { status: 400 })
  }

  let body: unknown

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = parseUpdateReviewBody(body)

  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const result = await updateReview(authResult.clerkUserId, {
      ...parsed.value,
      reviewId: reviewId.value,
    })

    return NextResponse.json(result)
  } catch (error) {
    return handlePayloadError(error)
  }
}
