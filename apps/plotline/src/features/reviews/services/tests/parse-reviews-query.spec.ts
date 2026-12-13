import { describe, expect, it } from 'vitest'

import { parseReviewsQuery } from '../parse-reviews-query'
import { MAX_REVIEW_SEARCH_LENGTH, reviewListSearchParams } from '../review-list'
import { STORED_RATING_ERROR } from '../stored-rating'

describe('parseReviewsQuery', () => {
  it('defaults to the first page of 100, recently rated', () => {
    expect(parseReviewsQuery(new URLSearchParams())).toEqual({
      ok: true,
      value: { page: 1, pageSize: 100, sort: 'recently-rated' },
    })
  })

  it('reads a later page, an exact rating, and a written title-and-body search', () => {
    expect(
      parseReviewsQuery(
        new URLSearchParams({
          mediaType: 'tv',
          page: '2',
          pageSize: '1000',
          q: '  alien  ',
          rating: '8.5',
          sort: 'newest',
          written: 'true',
        }),
      ),
    ).toEqual({
      ok: true,
      value: {
        mediaType: 'tv',
        page: 2,
        pageSize: 1000,
        q: 'alien',
        rating: 8.5,
        sort: 'newest',
        written: true,
      },
    })
  })

  it('round-trips the BFF query string', () => {
    const query = {
      mediaType: 'movie' as const,
      page: 3,
      pageSize: 50,
      q: 'heat',
      rating: 7,
      sort: 'title' as const,
      written: false,
    }
    const params = reviewListSearchParams(query)
    const search = new URLSearchParams()

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        search.set(key, String(value))
      }
    }

    expect(parseReviewsQuery(search)).toEqual({ ok: true, value: query })
  })

  it('rejects a page, page size, sort, type, rating, or search the list cannot apply', () => {
    expect(parseReviewsQuery(new URLSearchParams({ page: '0' }))).toEqual({
      error: 'Invalid page',
      ok: false,
    })
    expect(parseReviewsQuery(new URLSearchParams({ pageSize: '1001' }))).toEqual({
      error: 'Invalid pageSize',
      ok: false,
    })
    expect(parseReviewsQuery(new URLSearchParams({ sort: '-updatedAt' }))).toEqual({
      error: 'Invalid sort',
      ok: false,
    })
    expect(parseReviewsQuery(new URLSearchParams({ mediaType: 'film' }))).toEqual({
      error: 'Invalid mediaType',
      ok: false,
    })
    expect(parseReviewsQuery(new URLSearchParams({ rating: '7.2' }))).toEqual({
      error: STORED_RATING_ERROR,
      ok: false,
    })
    expect(parseReviewsQuery(new URLSearchParams({ rating: 'soon' }))).toEqual({
      error: 'Invalid rating',
      ok: false,
    })
    expect(parseReviewsQuery(new URLSearchParams({ written: 'yes' }))).toEqual({
      error: 'Invalid written filter',
      ok: false,
    })
    expect(
      parseReviewsQuery(new URLSearchParams({ q: 'a'.repeat(MAX_REVIEW_SEARCH_LENGTH + 1) })),
    ).toEqual({
      error: 'Search is too long',
      ok: false,
    })
  })

  it('treats a blank search as no search', () => {
    expect(parseReviewsQuery(new URLSearchParams({ q: '   ' }))).toEqual({
      ok: true,
      value: { page: 1, pageSize: 100, sort: 'recently-rated' },
    })
  })
})
