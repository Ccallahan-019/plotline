import { describe, expect, it } from 'vitest'

import { appendInFilter, appendRangeFilter } from '../append-in-filter'

describe('appendInFilter', () => {
  it('writes one indexed where param per value', () => {
    const params: Record<string, number | string> = { depth: 0 }

    appendInFilter(params, 'watchlist', [4, 9])

    expect(params).toEqual({
      depth: 0,
      'where[watchlist][in][0]': 4,
      'where[watchlist][in][1]': 9,
    })
  })

  it('leaves params untouched for no values', () => {
    const params: Record<string, number | string> = {}

    appendInFilter(params, 'id', [])

    expect(params).toEqual({})
  })
})

describe('appendRangeFilter', () => {
  it('writes inclusive bounds and keeps zero', () => {
    const params: Record<string, number | string> = { depth: 1 }

    appendRangeFilter(params, 'media.voteAverage', { max: 9, min: 0 })

    expect(params).toEqual({
      depth: 1,
      'where[media.voteAverage][greater_than_equal]': 0,
      'where[media.voteAverage][less_than_equal]': 9,
    })
  })

  it('omits a missing side', () => {
    const params: Record<string, number | string> = {}

    appendRangeFilter(params, 'media.releaseDate', { max: null, min: '1999-01-01' })

    expect(params).toEqual({
      'where[media.releaseDate][greater_than_equal]': '1999-01-01',
    })
  })
})
