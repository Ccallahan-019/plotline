'use client'

import type { ReviewWriteResult, UpsertReviewInput } from '../services/parse-review-write'

import { applyUpsertToReviewsPage } from '../services/optimistic-reviews'
import { putReview } from '../services/review-client'
import { useOptimisticReviewMutation } from './use-optimistic-review-mutation'

/**
 * Creates or updates the review for one media row.
 *
 * Sends `PUT /api/reviews`. An omitted body does not clear stored text. Matching
 * rows in cached review pages update immediately and roll back if the request
 * fails. When the request settles, review lists, the summary, library rows, the
 * dashboard, and the open title page refresh.
 *
 * @returns A React Query mutation for `UpsertReviewInput` → `ReviewWriteResult`
 */
export function useUpsertReview() {
  return useOptimisticReviewMutation<UpsertReviewInput, ReviewWriteResult>({
    mutationFn: putReview,
    patchPage: (page, filters, input) => applyUpsertToReviewsPage(page, filters, input),
  })
}
