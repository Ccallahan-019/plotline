import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import type { ReviewsPage } from '../review-list'

import { applyUpsertToReviewsPage } from '../optimistic-reviews'
import { reviewQueryKeys } from '../query-keys'
import {
  restoreReviewLists,
  snapshotReviewLists,
  writeOptimisticReviewLists,
} from '../review-list-cache'

describe('review list cache', () => {
  it('patches cached lists and rolls them back without touching the summary', async () => {
    const client = new QueryClient()
    const page = reviewsPage()
    const summary = { count: 1 }

    client.setQueryData(reviewQueryKeys.list(), page)
    client.setQueryData(reviewQueryKeys.summary(), summary)

    const snapshot = await snapshotReviewLists(client)

    writeOptimisticReviewLists(client, snapshot, (cached, filters) =>
      applyUpsertToReviewsPage(cached, filters, { mediaId: 10, rating: 9 }),
    )

    expect(client.getQueryData<ReviewsPage>(reviewQueryKeys.list())?.docs[0]?.rating).toBe(9)
    expect(client.getQueryData(reviewQueryKeys.summary())).toEqual(summary)

    restoreReviewLists(client, snapshot)

    expect(client.getQueryData<ReviewsPage>(reviewQueryKeys.list())?.docs[0]?.rating).toBe(8)
    expect(client.getQueryData(reviewQueryKeys.summary())).toEqual(summary)
  })
})

function reviewsPage(): ReviewsPage {
  return {
    docs: [
      {
        body: 'Kept',
        createdAt: '2026-01-01T00:00:00.000Z',
        id: 1,
        media: { id: 10, mediaType: 'movie', title: 'Alien' },
        profile: 1,
        rating: 8,
        updatedAt: '2026-01-02T00:00:00.000Z',
        visibility: 'private',
      } as ReviewsPage['docs'][number],
    ],
    hasNextPage: false,
    limit: 100,
    page: 1,
    totalDocs: 1,
    totalPages: 1,
  }
}
