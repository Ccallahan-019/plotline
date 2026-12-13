import type { Review } from '@plotline/payload-types'

import { fetchAllPages } from '@/lib/payload/fetch-all-pages'
import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

import { ratingSummary, type RatingSummary, type RatingSummaryReview } from './rating-summary'

// Same page size as the dashboard review loader, so the totals stay under the fetch-all page cap.
const REVIEW_SUMMARY_PAGE_SIZE = 1000

/**
 * Unfiltered lifetime totals for every review on the profile.
 *
 * Loads every page at `depth` 1, the same way the dashboard review loader walks
 * past a 100-doc page, then runs `ratingSummary`. List filters are not applied.
 * A row whose media did not populate is left out, because film and TV counts
 * need `mediaType`.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns Counts, means, and crowd copy for the whole profile
 * @throws When a Payload request fails or paging does not finish
 */
export async function getReviewSummary(clerkUserId: string): Promise<RatingSummary> {
  const reviews = await fetchAllPages<Review>(
    (page) =>
      payloadFetch<PayloadPaginatedDocs<Review>>('/api/reviews', {
        clerkUserId,
        method: 'GET',
        searchParams: {
          depth: 1,
          limit: REVIEW_SUMMARY_PAGE_SIZE,
          page,
          sort: 'id',
        },
      }),
    '/api/reviews',
  )

  return ratingSummary(toRatingSummaryReviews(reviews))
}

// One summary row, or null when media is still an id and the type is unknown.
function toRatingSummaryReview(review: Review): null | RatingSummaryReview {
  const { media, rating, visibility } = review

  if (typeof media !== 'object' || media == null) {
    return null
  }

  const { mediaType, voteAverage } = media

  return {
    mediaType,
    rating,
    visibility,
    voteAverage,
  }
}

// Drops rows whose media is only an id. The summary needs the populated type and vote average.
function toRatingSummaryReviews(reviews: readonly Review[]): RatingSummaryReview[] {
  return reviews.flatMap((review) => {
    const summaryReview = toRatingSummaryReview(review)

    return summaryReview == null ? [] : [summaryReview]
  })
}
