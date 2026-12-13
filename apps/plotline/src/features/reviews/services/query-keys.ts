import type { QueryKey } from '@tanstack/react-query'

import {
  isNormalizedReviewListFilters,
  type NormalizedReviewListFilters,
  normalizeReviewListFilters,
  type ReviewListQuery,
} from './review-list'

export const reviewQueryKeys = {
  all: ['reviews'] as const,
  list: (filters?: ReviewListQuery) =>
    ['reviews', 'list', normalizeReviewListFilters(filters)] as const,
  lists: () => ['reviews', 'list'] as const,
  summary: () => ['reviews', 'summary'] as const,
}

/**
 * Reads normalized filters back off a reviews list query key.
 *
 * Optimistic updates need the filters that produced the page. A key that is not
 * a list key is ignored.
 *
 * @param queryKey - A React Query key
 * @returns The list filters, or null when the key is not a reviews list
 */
export function normalizedFiltersFromQueryKey(
  queryKey: QueryKey,
): NormalizedReviewListFilters | null {
  if (queryKey[0] !== 'reviews' || queryKey[1] !== 'list') {
    return null
  }

  const filters = queryKey[2]

  if (!isNormalizedReviewListFilters(filters)) {
    return null
  }

  return filters
}
