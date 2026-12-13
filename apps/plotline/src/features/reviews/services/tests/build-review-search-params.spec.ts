import { describe, expect, it } from 'vitest'

import type { NormalizedReviewListFilters, ReviewListSort } from '../review-list'

import { buildReviewSearchParams } from '../build-review-search-params'

describe('buildReviewSearchParams', () => {
  it('loads depth 1 with no where clause when every filter is off', () => {
    expect(buildReviewSearchParams(filters())).toEqual({
      depth: 1,
      limit: 100,
      page: 1,
      sort: '-updatedAt,-id',
    })
  })

  it('requests a page size past the old 100-doc cap', () => {
    expect(buildReviewSearchParams(filters({ page: 3, pageSize: 1000 })).limit).toBe(1000)
    expect(buildReviewSearchParams(filters({ page: 3, pageSize: 1000 })).page).toBe(3)
  })

  it('filters one media type without wrapping a single clause in and', () => {
    expect(buildReviewSearchParams(filters({ mediaType: 'tv' }))).toMatchObject({
      'where[media.mediaType][equals]': 'tv',
    })
  })

  it('searches the title, and the body only when the list is written reviews', () => {
    expect(buildReviewSearchParams(filters({ q: 'heat' }))).toMatchObject({
      'where[media.title][like]': 'heat',
    })

    const written = buildReviewSearchParams(
      filters({
        mediaType: 'movie',
        page: 2,
        pageSize: 250,
        q: 'alien',
        rating: 8,
        sort: 'newest',
        written: true,
      }),
    )

    expect(written).toEqual({
      depth: 1,
      limit: 250,
      page: 2,
      sort: '-watchedAt,-updatedAt,-id',
      'where[and][0][media.mediaType][equals]': 'movie',
      'where[and][1][rating][equals]': 8,
      'where[and][2][body][exists]': 'true',
      'where[and][3][body][not_equals]': '',
      'where[and][4][or][0][media.title][like]': 'alien',
      'where[and][4][or][1][body][like]': 'alien',
    })
  })

  it('can require a watch date or only the reviews that have none', () => {
    expect(
      buildReviewSearchParams(filters({ sort: 'newest' }), {
        sort: 'newest',
        watchedAt: 'present',
      }),
    ).toMatchObject({
      sort: '-watchedAt,-updatedAt,-id',
      'where[watchedAt][exists]': 'true',
    })

    expect(
      buildReviewSearchParams(filters({ mediaType: 'movie' }), {
        page: 1,
        pageSize: 1,
        sort: 'recently-rated',
        watchedAt: 'missing',
      }),
    ).toMatchObject({
      limit: 1,
      sort: '-updatedAt,-id',
      'where[and][0][media.mediaType][equals]': 'movie',
      'where[and][1][watchedAt][exists]': 'false',
    })
  })

  it('treats a missing or empty body as not written', () => {
    expect(buildReviewSearchParams(filters({ written: false }))).toMatchObject({
      'where[or][0][body][exists]': 'false',
      'where[or][1][body][equals]': '',
    })
  })

  it('maps each named sort and keeps an id tie-break', () => {
    const sorts: Record<ReviewListSort, string> = {
      highest: '-rating,-updatedAt,-id',
      lowest: 'rating,-updatedAt,-id',
      newest: '-watchedAt,-updatedAt,-id',
      'oldest-rated': 'updatedAt,id',
      'oldest-watched': 'watchedAt,updatedAt,id',
      'recently-rated': '-updatedAt,-id',
      title: 'media.title,id',
    }

    for (const [sort, payloadSort] of Object.entries(sorts)) {
      expect(buildReviewSearchParams(filters({ sort: sort as ReviewListSort })).sort).toBe(
        payloadSort,
      )
    }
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
