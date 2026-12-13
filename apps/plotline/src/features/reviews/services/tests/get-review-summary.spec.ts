import type { Review } from '@plotline/payload-types'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

import { getReviewSummary } from '../get-review-summary'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

describe('getReviewSummary', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
  })

  it('returns an empty summary without reading a second page', async () => {
    vi.mocked(payloadFetch).mockResolvedValue(payloadPage([]))

    await expect(getReviewSummary('user_1')).resolves.toEqual({
      communityMean: null,
      count: 0,
      crowdCopy: null,
      filmCount: 0,
      meanDelta: null,
      privateCount: 0,
      tvCount: 0,
      yourMean: null,
    })
    expect(payloadFetch).toHaveBeenCalledTimes(1)
  })

  it('pages past 100 docs and skips a review whose media did not populate', async () => {
    vi.mocked(payloadFetch).mockImplementation(async (_path, init) => {
      const page = init?.searchParams?.page

      if (page === 1) {
        return payloadPage([review({ id: 1, rating: 8, visibility: 'private', voteAverage: 8 })], {
          hasNextPage: true,
          nextPage: 2,
          totalDocs: 3,
          totalPages: 2,
        })
      }

      return payloadPage(
        [
          review({
            id: 2,
            mediaType: 'tv',
            rating: 6,
            visibility: 'friends',
            voteAverage: null,
          }),
          review({ id: 3, media: 99, rating: 10 }),
        ],
        { hasPrevPage: true, page: 2, prevPage: 1, totalDocs: 3, totalPages: 2 },
      )
    })

    await expect(getReviewSummary('user_1')).resolves.toEqual({
      communityMean: 4,
      count: 2,
      crowdCopy: "You're in line with the crowd.",
      filmCount: 1,
      meanDelta: { label: '±0.0', stars: 0 },
      privateCount: 1,
      tvCount: 1,
      yourMean: 3.5,
    })

    const calls = vi.mocked(payloadFetch).mock.calls

    expect(calls).toHaveLength(2)
    expect(calls[0]?.[0]).toBe('/api/reviews')
    expect(calls[0]?.[1]).toMatchObject({
      clerkUserId: 'user_1',
      method: 'GET',
      searchParams: { depth: 1, limit: 1000, page: 1, sort: 'id' },
    })
    expect(calls[1]?.[1]).toMatchObject({
      searchParams: { depth: 1, limit: 1000, page: 2, sort: 'id' },
    })
    expect(whereKeys(calls[0]?.[1]?.searchParams)).toEqual([])
  })
})

type ReviewOverrides = {
  mediaType?: 'movie' | 'tv'
  voteAverage?: null | number
} & Partial<Review>

function payloadPage(
  docs: Review[],
  overrides: Partial<PayloadPaginatedDocs<Review>> = {},
): PayloadPaginatedDocs<Review> {
  return {
    docs,
    hasNextPage: false,
    hasPrevPage: false,
    limit: 1000,
    nextPage: null,
    page: 1,
    pagingCounter: 1,
    prevPage: null,
    totalDocs: docs.length,
    totalPages: 1,
    ...overrides,
  }
}

function review(overrides: ReviewOverrides): Review {
  const { media, mediaType = 'movie', voteAverage = 8, ...rest } = overrides

  return {
    createdAt: '2026-01-01T00:00:00.000Z',
    id: 1,
    media:
      media ??
      ({
        id: 10,
        mediaType,
        title: 'Alien',
        tmdbId: 1,
        voteAverage,
      } as Review['media']),
    profile: 1,
    rating: 8,
    updatedAt: '2026-01-02T00:00:00.000Z',
    visibility: 'private',
    ...rest,
  }
}

function whereKeys(
  searchParams: Record<string, number | string | undefined> | undefined,
): string[] {
  return Object.keys(searchParams ?? {}).filter((key) => key.startsWith('where'))
}
