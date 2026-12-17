import 'server-only'

import { getReviews } from '@/features/library/services/get-reviews'
import { PayloadClientError } from '@/lib/payload/payload-fetch'

import { getReviewSummary } from './get-review-summary'
import { ratingSummary, type RatingSummary } from './rating-summary'
import { EMPTY_REVIEWS_PAGE, type ReviewsPage } from './review-list'

export type InitialRatings = {
  initialReviews: null | ReviewsPage
  initialSummary: null | RatingSummary
}

/**
 * Prefetches the unfiltered ratings summary and the first recently rated page.
 *
 * The two reads run together. A missing profile is an empty list and summary
 * so the page can render its empty state. Payload answers that read with 403
 * when no profile exists, and some loaders use 404. Any other failure is
 * `null`, and the client loads that piece again.
 *
 * @param clerkUserId - Signed-in Clerk user id
 * @returns Prefetched totals and the first page, with nulls where a load failed
 */
export async function getInitialRatings(clerkUserId: string): Promise<InitialRatings> {
  const [reviews, summary] = await Promise.allSettled([
    getReviews(clerkUserId),
    getReviewSummary(clerkUserId),
  ])

  return {
    initialReviews: reviewsFromResult(reviews),
    initialSummary: summaryFromResult(summary),
  }
}

// True when Payload has no profile for this Clerk user.
function isMissingProfile(error: unknown): boolean {
  return error instanceof PayloadClientError && (error.status === 403 || error.status === 404)
}

// The first page, an empty page for a missing profile, or null when the load failed.
function reviewsFromResult(result: PromiseSettledResult<ReviewsPage>): null | ReviewsPage {
  if (result.status === 'fulfilled') {
    return result.value
  }

  if (isMissingProfile(result.reason)) {
    return EMPTY_REVIEWS_PAGE
  }

  return null
}

// Unfiltered totals, zeros for a missing profile, or null when the load failed.
function summaryFromResult(result: PromiseSettledResult<RatingSummary>): null | RatingSummary {
  if (result.status === 'fulfilled') {
    return result.value
  }

  if (isMissingProfile(result.reason)) {
    return ratingSummary([])
  }

  return null
}
