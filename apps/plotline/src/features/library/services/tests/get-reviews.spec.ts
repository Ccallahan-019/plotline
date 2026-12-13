import type { Review } from '@plotline/payload-types'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { buildReviewSearchParams } from '@/features/reviews/services/build-review-search-params'
import { normalizeReviewListFilters } from '@/features/reviews/services/review-list'
import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

import { getReviews } from '../get-reviews'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

const page = {
  docs: [{ id: 4 }],
  hasNextPage: true,
  hasPrevPage: true,
  limit: 250,
  nextPage: 3,
  page: 2,
  pagingCounter: 251,
  prevPage: 1,
  totalDocs: 400,
  totalPages: 2,
} as PayloadPaginatedDocs<Review>

describe('getReviews', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
    vi.mocked(payloadFetch).mockResolvedValue(page)
  })

  it('loads the first 100 reviews at depth 1 when no filters are set', async () => {
    await getReviews('user_1')

    expect(payloadFetch).toHaveBeenCalledWith('/api/reviews', {
      clerkUserId: 'user_1',
      method: 'GET',
      searchParams: {
        depth: 1,
        limit: 100,
        page: 1,
        sort: '-updatedAt,-id',
      },
    })
  })

  it('requests a later page larger than the old 100-doc cap', async () => {
    const filters = {
      mediaType: 'movie' as const,
      page: 2,
      pageSize: 250,
      q: 'alien',
      rating: 9,
      sort: 'highest' as const,
      written: true,
    }

    await expect(getReviews('user_1', filters)).resolves.toEqual({
      docs: page.docs,
      hasNextPage: true,
      limit: 250,
      page: 2,
      totalDocs: 400,
      totalPages: 2,
    })
    expect(payloadFetch).toHaveBeenCalledWith('/api/reviews', {
      clerkUserId: 'user_1',
      method: 'GET',
      searchParams: buildReviewSearchParams(normalizeReviewListFilters(filters)),
    })
  })

  it('lists a dated review before an undated one when sorting newest', async () => {
    vi.mocked(payloadFetch).mockImplementation(async (_path, init) => {
      const searchParams = init?.searchParams ?? {}
      const exists = searchParams['where[watchedAt][exists]']
      const pageNumber = Number(searchParams.page ?? 1)
      const limit = Number(searchParams.limit ?? 100)

      if (exists === 'true') {
        return payloadPage(pageNumber === 1 ? [{ id: 2 }] : [], {
          limit,
          page: pageNumber,
          totalDocs: 1,
        })
      }

      return payloadPage([{ id: 9 }], { limit, page: pageNumber, totalDocs: 1 })
    })

    await expect(getReviews('user_1', { pageSize: 1, sort: 'newest' })).resolves.toEqual({
      docs: [{ id: 2 }],
      hasNextPage: true,
      limit: 1,
      page: 1,
      totalDocs: 2,
      totalPages: 2,
    })
    await expect(
      getReviews('user_1', { page: 2, pageSize: 1, sort: 'newest' }),
    ).resolves.toMatchObject({
      docs: [{ id: 9 }],
      hasNextPage: false,
      page: 2,
      totalDocs: 2,
    })
  })
})

function payloadPage(
  docs: { id: number }[],
  options: { limit: number; page?: number; totalDocs: number },
): PayloadPaginatedDocs<Review> {
  const { limit, page: pageNumber = 1, totalDocs } = options
  const totalPages = totalDocs > 0 ? Math.ceil(totalDocs / limit) : 1

  return {
    docs,
    hasNextPage: totalPages > pageNumber,
    hasPrevPage: pageNumber > 1,
    limit,
    nextPage: totalPages > pageNumber ? pageNumber + 1 : null,
    page: pageNumber,
    pagingCounter: (pageNumber - 1) * limit + 1,
    prevPage: pageNumber > 1 ? pageNumber - 1 : null,
    totalDocs,
    totalPages,
  } as PayloadPaginatedDocs<Review>
}
