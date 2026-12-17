import { describe, expect, it } from 'vitest'

import { getDefaultRuntimeRange, getDefaultYearRange } from '@/features/media-grid/filters/constants'

import { parseLibraryItemsQuery } from '../parse-library-items-query'

describe('parseLibraryItemsQuery', () => {
  it('reads genre, year, rating, runtime, and provider ids with the page request', () => {
    const query = parseLibraryItemsQuery(
      new URLSearchParams(
        'genreIds=35,18&yearMin=1985&yearMax=1999&ratingMin=6.5&ratingMax=10&runtimeMin=40&runtimeMax=180&providerIds=337,8&statuses=planned&page=2&pageSize=48&sort=started',
      ),
    )

    expect(query.filters).toEqual({
      genreIds: [18, 35],
      providerIds: [8, 337],
      ratingMax: 10,
      ratingMin: 6.5,
      runtimeMax: 180,
      runtimeMin: 40,
      statuses: ['planned'],
      yearMax: 1999,
      yearMin: 1985,
    })
    expect(query.page).toBe(2)
    expect(query.pageSize).toBe(48)
    expect(query.sort).toBe('started')
  })

  it('drops invalid numbers and default year and runtime bounds', () => {
    const { max: yearMax, min: yearMin } = getDefaultYearRange()
    const { max: runtimeMax, min: runtimeMin } = getDefaultRuntimeRange()
    const query = parseLibraryItemsQuery(
      new URLSearchParams({
        genreIds: 'nope',
        providerIds: '8,nope',
        ratingMin: 'high',
        runtimeMax: String(runtimeMax),
        runtimeMin: String(runtimeMin),
        yearMax: String(yearMax),
        yearMin: String(yearMin),
      }),
    )

    expect(query.filters).toEqual({
      providerIds: [8],
    })
    expect(query.page).toBe(1)
    expect(query.pageSize).toBe(24)
  })

  it('reads a catalog media id and ignores one that is not a positive integer', () => {
    expect(parseLibraryItemsQuery(new URLSearchParams('mediaId=42')).mediaId).toBe(42)
    expect(parseLibraryItemsQuery(new URLSearchParams('mediaId=0')).mediaId).toBeUndefined()
    expect(parseLibraryItemsQuery(new URLSearchParams('mediaId=nope')).mediaId).toBeUndefined()
  })
})
