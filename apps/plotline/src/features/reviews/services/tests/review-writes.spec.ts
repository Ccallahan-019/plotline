import { beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import { deleteReview, updateReview, upsertReview } from '../review-writes'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

describe('review writes', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
    vi.mocked(payloadFetch).mockResolvedValue({ review: { id: 12 } })
  })

  it('upserts by media id and omits a body that was not sent', async () => {
    await upsertReview('user_1', { mediaId: 3, rating: 8 })

    expect(payloadFetch).toHaveBeenCalledWith('/api/reviews/profile', {
      body: { mediaId: 3, rating: 8 },
      clerkUserId: 'user_1',
      method: 'PUT',
    })
  })

  it('patches one owned review and deletes by that id', async () => {
    await updateReview('user_1', { rating: 9, reviewId: 12, visibility: 'public' })
    await deleteReview('user_1', 12)

    expect(payloadFetch).toHaveBeenNthCalledWith(1, '/api/reviews/profile/12', {
      body: { rating: 9, visibility: 'public' },
      clerkUserId: 'user_1',
      method: 'PATCH',
    })
    expect(payloadFetch).toHaveBeenNthCalledWith(2, '/api/reviews/profile/12', {
      clerkUserId: 'user_1',
      method: 'DELETE',
    })
  })
})
