import { describe, expect, it } from 'vitest'

import { buildLibraryItemSearchParams } from '../build-library-item-search-params'

describe('buildLibraryItemSearchParams', () => {
  it('writes media where clauses for genre, year, rating, runtime, and streaming matches', () => {
    const params = buildLibraryItemSearchParams({
      genreIds: [18, 35],
      mediaIds: [11, 12],
      ratingMax: 9.5,
      ratingMin: 7,
      runtimeMax: 140,
      runtimeMin: 90,
      statuses: ['watching'],
      yearMax: 2012,
      yearMin: 2010,
    })

    expect(params).toMatchObject({
      'where[media.genres.tmdbId][in][0]': 18,
      'where[media.genres.tmdbId][in][1]': 35,
      'where[media.releaseDate][greater_than_equal]': '2010-01-01',
      'where[media.releaseDate][less_than_equal]': '2012-12-31',
      'where[media.runtime][greater_than_equal]': 90,
      'where[media.runtime][less_than_equal]': 140,
      'where[media.voteAverage][greater_than_equal]': 7,
      'where[media.voteAverage][less_than_equal]': 9.5,
      'where[media][in][0]': 11,
      'where[media][in][1]': 12,
      'where[status][in][0]': 'watching',
    })
  })

  it('omits an unset side of a range and keeps a zero minimum', () => {
    const params = buildLibraryItemSearchParams({
      ratingMin: 0,
      yearMax: 2012,
    })

    expect(params['where[media.releaseDate][less_than_equal]']).toBe('2012-12-31')
    expect(params).not.toHaveProperty('where[media.releaseDate][greater_than_equal]')
    expect(params['where[media.voteAverage][greater_than_equal]']).toBe(0)
    expect(params).not.toHaveProperty('where[media.voteAverage][less_than_equal]')
  })

  it('does not filter flatrate keys through the library-item relationship', () => {
    const params = buildLibraryItemSearchParams({ mediaIds: [11] })
    const flatrateKeys = Object.keys(params).filter((key) => key.includes('flatrateProviderKeys'))

    expect(params['where[media][in][0]']).toBe(11)
    expect(flatrateKeys).toEqual([])
  })

  it('leaves media where clauses off when catalog filters are unset', () => {
    const params = buildLibraryItemSearchParams({})
    const mediaWhereKeys = Object.keys(params).filter((key) => key.startsWith('where[media.'))

    expect(mediaWhereKeys).toEqual([])
  })
})
