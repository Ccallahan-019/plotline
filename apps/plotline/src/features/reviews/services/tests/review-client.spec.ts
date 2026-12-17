import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchJson, FetchJsonError } from '@/lib/api/fetch-json'

import { ratingSummary } from '../rating-summary'
import { fetchReviews, fetchReviewSummary } from '../review-client'
import { EMPTY_REVIEWS_PAGE } from '../review-list'

vi.mock('@/lib/api/fetch-json', () => {
  class FetchJsonError extends Error {
    body?: unknown
    status: number

    constructor(message: string, status: number, body?: unknown) {
      super(message)
      this.name = 'FetchJsonError'
      this.status = status
      this.body = body
    }
  }

  return {
    fetchJson: vi.fn(),
    FetchJsonError,
  }
})

describe('review reads for a missing profile', () => {
  beforeEach(() => {
    vi.mocked(fetchJson).mockReset()
  })

  it('returns an empty page when the reviews read is forbidden', async () => {
    vi.mocked(fetchJson).mockRejectedValue(new FetchJsonError('forbidden', 403))

    await expect(fetchReviews()).resolves.toEqual(EMPTY_REVIEWS_PAGE)
  })

  it('returns a zero summary when the summary read is forbidden', async () => {
    vi.mocked(fetchJson).mockRejectedValue(new FetchJsonError('forbidden', 403))

    await expect(fetchReviewSummary()).resolves.toEqual(ratingSummary([]))
  })

  it('rethrows other review read failures', async () => {
    const error = new FetchJsonError('unavailable', 503)

    vi.mocked(fetchJson).mockRejectedValue(error)

    await expect(fetchReviews()).rejects.toBe(error)
  })
})
