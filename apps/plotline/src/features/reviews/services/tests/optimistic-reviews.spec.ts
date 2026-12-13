import type { Review } from '@plotline/payload-types'

import { describe, expect, it } from 'vitest'

import type { NormalizedReviewListFilters, ReviewsPage } from '../review-list'

import {
  applyUpdateToReviewsPage,
  applyUpsertToReviewsPage,
  removeReviewFromPage,
} from '../optimistic-reviews'

describe('applyUpsertToReviewsPage', () => {
  it('changes the rating and keeps an omitted body', () => {
    const original = ratedReview({ body: 'Kept', rating: 8 })
    const page = reviewsPage([original])

    const next = applyUpsertToReviewsPage(page, filters(), { mediaId: 10, rating: 9 })

    expect(next.docs[0]).toMatchObject({ body: 'Kept', rating: 9, visibility: 'private' })
    expect(next.docs[0]?.updatedAt).toBe(original.updatedAt)
    expect(original.rating).toBe(8)
    expect(next.totalDocs).toBe(1)
  })

  it('clears a null or blank body and trims text that remains', () => {
    const cleared = applyUpsertToReviewsPage(
      reviewsPage([ratedReview({ body: 'Kept' })]),
      filters(),
      {
        body: null,
        mediaId: 10,
        rating: 8,
      },
    )
    const blank = applyUpsertToReviewsPage(
      reviewsPage([ratedReview({ body: 'Kept' })]),
      filters(),
      {
        body: '   ',
        mediaId: 10,
        rating: 8,
      },
    )
    const trimmed = applyUpsertToReviewsPage(reviewsPage([ratedReview()]), filters(), {
      body: '  hello  ',
      mediaId: 10,
      rating: 8,
    })

    expect(cleared.docs[0]?.body).toBeNull()
    expect(blank.docs[0]?.body).toBeNull()
    expect(trimmed.docs[0]?.body).toBe('hello')
  })

  it('drops a row that no longer matches the rating or written filter', () => {
    const kept = ratedReview({
      id: 2,
      media: { id: 11, mediaType: 'movie', title: 'Heat' } as Review['media'],
    })
    const page = reviewsPage([ratedReview(), kept], { totalDocs: 2 })
    const rerated = applyUpsertToReviewsPage(page, filters({ rating: 8 }), {
      mediaId: 10,
      rating: 9,
    })

    expect(rerated.docs).toEqual([kept])
    expect(rerated.totalDocs).toBe(1)
    expect(rerated.docs[0]).toBe(kept)

    const unwrote = applyUpsertToReviewsPage(
      reviewsPage([ratedReview({ body: 'Kept' })], { totalDocs: 4 }),
      filters({ written: true }),
      {
        body: null,
        mediaId: 10,
        rating: 8,
      },
    )

    expect(unwrote.docs).toEqual([])
    expect(unwrote.totalDocs).toBe(3)
  })

  it('keeps a title match and drops a written search that no longer matches', () => {
    const alien = ratedReview({ body: 'nope', media: media({ title: 'Alien' }) })
    const kept = applyUpsertToReviewsPage(reviewsPage([alien]), filters({ q: 'ALI' }), {
      mediaId: 10,
      rating: 9,
    })

    expect(kept.docs).toHaveLength(1)

    const dropped = applyUpsertToReviewsPage(
      reviewsPage([ratedReview({ body: 'an alien story', media: media({ title: 'Heat' }) })]),
      filters({ q: 'alien', written: true }),
      { body: 'nope', mediaId: 10, rating: 8 },
    )

    expect(dropped.docs).toEqual([])
  })

  it('keeps a title when every search word appears in any order', () => {
    const tale = ratedReview({ media: media({ title: "A Knight's Dark Tale" }) })
    const next = applyUpsertToReviewsPage(reviewsPage([tale]), filters({ q: 'dark knight' }), {
      mediaId: 10,
      rating: 9,
    })

    expect(next.docs).toHaveLength(1)
    expect(next.totalDocs).toBe(1)
  })

  it('drops a written search unless one field contains every word', () => {
    const split = ratedReview({
      body: 'a knight',
      media: media({ title: 'Dark Heat' }),
    })
    const dropped = applyUpsertToReviewsPage(
      reviewsPage([split]),
      filters({ q: 'dark knight', written: true }),
      { mediaId: 10, rating: 9 },
    )
    const kept = applyUpsertToReviewsPage(
      reviewsPage([ratedReview({ body: 'the dark knight', media: media({ title: 'Heat' }) })]),
      filters({ q: 'dark knight', written: true }),
      { mediaId: 10, rating: 9 },
    )

    expect(dropped.docs).toEqual([])
    expect(kept.docs).toHaveLength(1)
  })

  it('leaves the page alone when the media id is not on it', () => {
    const page = reviewsPage([ratedReview({ media: 11 })])

    expect(applyUpsertToReviewsPage(page, filters(), { mediaId: 10, rating: 9 })).toBe(page)
  })
})

describe('applyUpdateToReviewsPage', () => {
  it('patches the review id and leaves a different row untouched', () => {
    const other = ratedReview({ id: 2, rating: 6 })
    const page = reviewsPage([ratedReview(), other])
    const next = applyUpdateToReviewsPage(page, filters(), {
      containsSpoilers: true,
      reviewId: 1,
      visibility: 'public',
    })

    expect(next.docs[0]).toMatchObject({ containsSpoilers: true, rating: 8, visibility: 'public' })
    expect(next.docs[1]).toBe(other)
  })
})

describe('removeReviewFromPage', () => {
  it('removes the row, drops the filtered total, and closes the next page', () => {
    const row = ratedReview()
    const page = reviewsPage([row], {
      hasNextPage: true,
      limit: 100,
      totalDocs: 101,
      totalPages: 2,
    })
    const next = removeReviewFromPage(page, row.id)

    expect(next.docs).toEqual([])
    expect(next.totalDocs).toBe(100)
    expect(next.totalPages).toBe(1)
    expect(next.hasNextPage).toBe(false)
  })

  it('returns the same page when the id is not on it', () => {
    const page = reviewsPage([ratedReview()])

    expect(removeReviewFromPage(page, 99)).toBe(page)
  })
})

function filters(
  overrides: Partial<NormalizedReviewListFilters> = {},
): NormalizedReviewListFilters {
  return {
    mediaType: null,
    page: 1,
    pageSize: 100,
    q: null,
    rating: null,
    sort: 'recently-rated',
    written: null,
    ...overrides,
  }
}

function media(overrides: { title?: string } = {}): Review['media'] {
  return {
    id: 10,
    mediaType: 'movie',
    title: overrides.title ?? 'Alien',
  } as Review['media']
}

function ratedReview(overrides: Partial<Review> = {}): Review {
  return {
    body: 'Kept',
    containsSpoilers: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    id: 1,
    media: media(),
    profile: 1,
    rating: 8,
    updatedAt: '2026-01-02T00:00:00.000Z',
    visibility: 'private',
    ...overrides,
  }
}

function reviewsPage(docs: Review[], overrides: Partial<ReviewsPage> = {}): ReviewsPage {
  return {
    docs,
    hasNextPage: false,
    limit: 100,
    page: 1,
    totalDocs: docs.length,
    totalPages: 1,
    ...overrides,
  }
}
