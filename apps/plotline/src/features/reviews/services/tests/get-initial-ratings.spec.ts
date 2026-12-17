import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getReviews } from '@/features/library/services/get-reviews'
import { PayloadClientError } from '@/lib/payload/payload-fetch'

import { getInitialRatings } from '../get-initial-ratings'
import { getReviewSummary } from '../get-review-summary'
import { ratingSummary } from '../rating-summary'
import { EMPTY_REVIEWS_PAGE } from '../review-list'

const { getReviewsMock, getReviewSummaryMock } = vi.hoisted(() => ({
  getReviewsMock: vi.fn(),
  getReviewSummaryMock: vi.fn(),
}))

vi.mock('server-only', () => ({}))

vi.mock('@/features/library/services/get-reviews', () => ({
  getReviews: getReviewsMock,
}))

vi.mock('../get-review-summary', () => ({
  getReviewSummary: getReviewSummaryMock,
}))

const reviewsPage = {
  ...EMPTY_REVIEWS_PAGE,
  docs: [{ id: 4 }],
  totalDocs: 1,
}

describe('getInitialRatings', () => {
  beforeEach(() => {
    getReviewsMock.mockReset()
    getReviewSummaryMock.mockReset()
  })

  it('returns the prefetched page and summary', async () => {
    const summary = ratingSummary([])

    getReviewsMock.mockResolvedValue(reviewsPage)
    getReviewSummaryMock.mockResolvedValue(summary)

    await expect(getInitialRatings('user_1')).resolves.toEqual({
      initialReviews: reviewsPage,
      initialSummary: summary,
    })
    expect(getReviews).toHaveBeenCalledWith('user_1')
    expect(getReviewSummary).toHaveBeenCalledWith('user_1')
  })

  it('treats a missing profile as an empty list and summary', async () => {
    getReviewsMock.mockRejectedValue(new PayloadClientError('forbidden', 403))
    getReviewSummaryMock.mockRejectedValue(new PayloadClientError('missing', 404))

    await expect(getInitialRatings('user_1')).resolves.toEqual({
      initialReviews: EMPTY_REVIEWS_PAGE,
      initialSummary: ratingSummary([]),
    })
  })

  it('leaves a failed load null so the client can retry', async () => {
    getReviewsMock.mockRejectedValue(new PayloadClientError('unavailable', 503))
    getReviewSummaryMock.mockRejectedValue(new Error('network'))

    await expect(getInitialRatings('user_1')).resolves.toEqual({
      initialReviews: null,
      initialSummary: null,
    })
  })
})
