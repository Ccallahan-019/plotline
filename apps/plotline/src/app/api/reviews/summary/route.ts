import { NextResponse } from 'next/server'

import { getReviewSummary } from '@/features/reviews/services/get-review-summary'
import { handlePayloadError } from '@/lib/api/handle-payload-error'
import { requireClerkUserId } from '@/lib/api/require-clerk-user-id'

export async function GET() {
  const authResult = await requireClerkUserId()

  if (authResult instanceof NextResponse) {
    return authResult
  }

  try {
    const summary = await getReviewSummary(authResult.clerkUserId)

    return NextResponse.json(summary)
  } catch (error) {
    return handlePayloadError(error)
  }
}
