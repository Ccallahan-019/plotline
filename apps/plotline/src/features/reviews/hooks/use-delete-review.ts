'use client'

import type { DeleteReviewResult } from '../services/parse-review-write'

import { removeReviewFromPage } from '../services/optimistic-reviews'
import { deleteReview } from '../services/review-client'
import { useOptimisticReviewMutation } from './use-optimistic-review-mutation'

export type DeleteReviewInput = {
  reviewId: number
}

/**
 * Deletes one review.
 *
 * Sends `DELETE /api/reviews/:id`. The row leaves cached review pages immediately
 * and comes back if the request fails. When the request settles, review lists,
 * the summary, library rows, the dashboard, and the open title page refresh.
 *
 * @returns A React Query mutation for `DeleteReviewInput` → `DeleteReviewResult`
 */
export function useDeleteReview() {
  return useOptimisticReviewMutation<DeleteReviewInput, DeleteReviewResult>({
    mutationFn: ({ reviewId }) => deleteReview(reviewId),
    patchPage: (page, _filters, { reviewId }) => removeReviewFromPage(page, reviewId),
  })
}
