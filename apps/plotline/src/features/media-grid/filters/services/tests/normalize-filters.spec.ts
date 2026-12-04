import { describe, expect, it } from 'vitest'

import { getDefaultRuntimeRange, getDefaultYearRange } from '../../constants'
import { normalizeMediaFilters, toPayloadLibraryFilters, toTmdbDiscoverFilters } from '../normalize-filters'

describe('normalizeMediaFilters certifications', () => {
  it('keeps a rating token and drops blank, NR, and unsafe text', () => {
    expect(
      normalizeMediaFilters({
        certificationMax: ' NR ',
        certificationMin: ' PG-13 ',
      }),
    ).toEqual({
      certificationMin: 'PG-13',
    })

    expect(normalizeMediaFilters({ certificationMin: 'PG-13;drop' })).toEqual({})
    expect(normalizeMediaFilters({ certificationMax: 'MA15+' })).toEqual({
      certificationMax: 'MA15+',
    })
  })
})

describe('toPayloadLibraryFilters', () => {
  it('keeps genre, year, rating, runtime, and provider ids for the library query', () => {
    expect(
      toPayloadLibraryFilters({
        genreIds: [28, 12],
        providerIds: [9, 8],
        ratingMax: 9,
        ratingMin: 7,
        runtimeMax: 120,
        runtimeMin: 90,
        statuses: ['watching'],
        yearMax: 2000,
        yearMin: 1990,
      }),
    ).toEqual({
      genreIds: [12, 28],
      mediaTypes: undefined,
      onWatchlist: undefined,
      providerIds: [8, 9],
      ratingMax: 9,
      ratingMin: 7,
      runtimeMax: 120,
      runtimeMin: 90,
      sources: undefined,
      statuses: ['watching'],
      watchlistIds: undefined,
      yearMax: 2000,
      yearMin: 1990,
    })
  })

  it('keeps a zero rating minimum and drops default year and runtime ends', () => {
    const { max: yearMax, min: yearMin } = getDefaultYearRange()
    const { max: runtimeMax, min: runtimeMin } = getDefaultRuntimeRange()

    expect(
      toPayloadLibraryFilters({
        certificationMin: 'PG-13',
        keywords: [{ id: 1, name: 'space' }],
        ratingMin: 0,
        runtimeMax,
        runtimeMin,
        yearMax,
        yearMin,
      }),
    ).toEqual({
      genreIds: undefined,
      mediaTypes: undefined,
      onWatchlist: undefined,
      providerIds: undefined,
      ratingMax: undefined,
      ratingMin: 0,
      runtimeMax: undefined,
      runtimeMin: undefined,
      sources: undefined,
      statuses: undefined,
      watchlistIds: undefined,
      yearMax: undefined,
      yearMin: undefined,
    })
  })
})

describe('toTmdbDiscoverFilters certifications', () => {
  it('sends the same tokens the search route keeps', () => {
    expect(
      toTmdbDiscoverFilters({
        certificationMax: 'nr',
        certificationMin: 'R',
      }),
    ).toMatchObject({
      certificationMax: undefined,
      certificationMin: 'R',
    })
  })
})
