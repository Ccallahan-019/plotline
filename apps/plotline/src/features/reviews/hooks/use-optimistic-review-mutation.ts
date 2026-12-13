'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import type { NormalizedReviewListFilters, ReviewsPage } from '../services/review-list'

import { invalidateReviewQueries } from '../services/invalidate-review-queries'
import {
  restoreReviewLists,
  type ReviewListSnapshot,
  snapshotReviewLists,
  writeOptimisticReviewLists,
} from '../services/review-list-cache'

type UseOptimisticReviewMutationOptions<TInput, TResult> = {
  mutationFn: (input: TInput) => Promise<TResult>
  patchPage: (page: ReviewsPage, filters: NormalizedReviewListFilters, input: TInput) => ReviewsPage
}

/**
 * Shared optimistic flow for review writes.
 *
 * Cancels in-flight review queries, snapshots cached list pages, and applies
 * `patchPage` before the request. Restores that snapshot when the request fails.
 * When the request settles, refreshes review lists, the summary, library rows,
 * the dashboard, and the open title page.
 *
 * @param options.mutationFn - Request that writes the review
 * @param options.patchPage - Pure cache patch for one loaded page
 * @returns A React Query mutation for `TInput` → `TResult`
 */
export function useOptimisticReviewMutation<TInput, TResult>({
  mutationFn,
  patchPage,
}: UseOptimisticReviewMutationOptions<TInput, TResult>) {
  const queryClient = useQueryClient()

  return useMutation<TResult, Error, TInput, ReviewListSnapshot>({
    mutationFn,
    onError: (_error, _input, snapshot) => {
      restoreReviewLists(queryClient, snapshot)
    },
    onMutate: async (input) => {
      const snapshot = await snapshotReviewLists(queryClient)

      writeOptimisticReviewLists(queryClient, snapshot, (page, filters) =>
        patchPage(page, filters, input),
      )

      return snapshot
    },
    onSettled: () => {
      invalidateReviewQueries(queryClient)
    },
  })
}
