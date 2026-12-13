'use client'

import { useQuery } from '@tanstack/react-query'

import type { RatingSummary } from '../services/rating-summary'

import { reviewQueryKeys } from '../services/query-keys'
import { fetchReviewSummary } from '../services/review-client'

type UseReviewSummaryOptions = {
  initialData?: RatingSummary
}

/**
 * Loads unfiltered rating totals for the ratings cards and the reviews header.
 *
 * The summary ignores list filters. It is one cache entry under `reviews`, so a
 * review write refreshes it with the lists.
 *
 * @param options.initialData - Server-prefetched summary
 * @returns A React Query result for `RatingSummary`
 */
export function useReviewSummary(options?: UseReviewSummaryOptions) {
  return useQuery({
    initialData: options?.initialData,
    queryFn: fetchReviewSummary,
    queryKey: reviewQueryKeys.summary(),
  })
}
