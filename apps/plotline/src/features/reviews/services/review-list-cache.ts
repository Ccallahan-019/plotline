import type { QueryClient, QueryKey } from '@tanstack/react-query'

import type { NormalizedReviewListFilters, ReviewsPage } from './review-list'

import { normalizedFiltersFromQueryKey, reviewQueryKeys } from './query-keys'

export type ReviewListSnapshot = Array<[QueryKey, ReviewsPage | undefined]>

/**
 * Puts cached review lists back to a pre-mutation snapshot.
 *
 * @param queryClient - Client holding review list queries
 * @param snapshot - Snapshot from `snapshotReviewLists`; ignored when missing
 */
export function restoreReviewLists(
  queryClient: QueryClient,
  snapshot: ReviewListSnapshot | undefined,
): void {
  if (!snapshot) {
    return
  }

  for (const [queryKey, page] of snapshot) {
    queryClient.setQueryData(queryKey, page)
  }
}

/**
 * Cancels in-flight review queries and copies every cached list page.
 *
 * The summary is cancelled with the lists so a refetch cannot land between the
 * snapshot and the optimistic write. Summary data is not part of the snapshot.
 *
 * @param queryClient - Client holding review queries
 * @returns List pages to restore if the mutation fails
 */
export async function snapshotReviewLists(queryClient: QueryClient): Promise<ReviewListSnapshot> {
  await queryClient.cancelQueries({ queryKey: reviewQueryKeys.all })

  return queryClient.getQueriesData<ReviewsPage>({ queryKey: reviewQueryKeys.lists() })
}

/**
 * Writes an optimistic page over each snapshotted list.
 *
 * A key that is not a reviews list is skipped. The summary cache is not in the
 * snapshot, so it stays until invalidation.
 *
 * @param queryClient - Client holding review list queries
 * @param snapshot - Pages captured before the write
 * @param patchPage - Pure update for one page and the filters that loaded it
 */
export function writeOptimisticReviewLists(
  queryClient: QueryClient,
  snapshot: ReviewListSnapshot,
  patchPage: (page: ReviewsPage, filters: NormalizedReviewListFilters) => ReviewsPage,
): void {
  for (const [queryKey, page] of snapshot) {
    const filters = normalizedFiltersFromQueryKey(queryKey)

    if (!page || !filters) {
      continue
    }

    queryClient.setQueryData(queryKey, patchPage(page, filters))
  }
}
