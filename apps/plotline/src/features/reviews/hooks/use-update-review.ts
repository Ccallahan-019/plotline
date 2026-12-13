'use client'

import type { ReviewWriteResult, UpdateReviewInput } from '../services/parse-review-write'

import { applyUpdateToReviewsPage } from '../services/optimistic-reviews'
import { patchReview } from '../services/review-client'
import { useOptimisticReviewMutation } from './use-optimistic-review-mutation'

/**
 * Updates rating, body, visibility, or the spoiler flag on one review.
 *
 * Sends `PATCH /api/reviews/:id`. Omitted fields stay as stored. The matching
 * row in cached review pages updates immediately and rolls back if the request
 * fails. When the request settles, review lists, the summary, library rows, the
 * dashboard, and the open title page refresh.
 *
 * @returns A React Query mutation for `UpdateReviewInput` → `ReviewWriteResult`
 */
export function useUpdateReview() {
  return useOptimisticReviewMutation<UpdateReviewInput, ReviewWriteResult>({
    mutationFn: patchReview,
    patchPage: (page, filters, input) => applyUpdateToReviewsPage(page, filters, input),
  })
}
