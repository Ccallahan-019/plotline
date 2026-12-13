import type { QueryClient } from '@tanstack/react-query'

import { invalidateAfterReviewMutation } from '@/features/library/services/invalidate-library-queries'

/**
 * Refreshes review lists, the ratings summary, library rows, dashboard aggregates,
 * and any open title page after a review write.
 *
 * `invalidateAfterReviewMutation` covers the `reviews` prefix (lists and summary),
 * `library-items`, and the dashboard. The title page is a separate `media-title`
 * query, so a hero rating stays in sync too.
 *
 * @param queryClient - React Query client holding those caches
 */
export function invalidateReviewQueries(queryClient: QueryClient): void {
  invalidateAfterReviewMutation(queryClient)
  void queryClient.invalidateQueries({ queryKey: ['media-title'] })
}
