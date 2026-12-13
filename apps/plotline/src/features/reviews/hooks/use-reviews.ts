'use client'

import { useQuery } from '@tanstack/react-query'

import type { ReviewListQuery, ReviewsPage } from '../services/review-list'

import { reviewQueryKeys } from '../services/query-keys'
import { fetchReviews } from '../services/review-client'

type UseReviewsOptions = {
  initialData?: ReviewsPage
}

/**
 * Loads one page of the signed-in user's reviews.
 *
 * The query key includes media type, exact rating, search, sort, written, and
 * the page, so a filtered table does not reuse an unfiltered page. `pageSize`
 * can pass the old 100-doc cap, and `page` reads the following pages.
 *
 * @param filters - List filters. Omitted fields use the first page, 100 rows, and recently rated
 * @param options.initialData - Server-prefetched page for these filters
 * @returns A React Query result for one `ReviewsPage`
 */
export function useReviews(filters?: ReviewListQuery, options?: UseReviewsOptions) {
  return useQuery({
    initialData: options?.initialData,
    queryFn: () => fetchReviews(filters),
    queryKey: reviewQueryKeys.list(filters),
  })
}
