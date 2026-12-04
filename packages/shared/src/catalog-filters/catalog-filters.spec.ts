import { describe, expect, it } from 'vitest'

import type { TmdbTitleWatchProviders } from '../tmdb/schemas'

import {
  flatrateProviderKey,
  flatrateProviderKeysFromTitleProviders,
  matchesCatalogFilters,
  releaseDateBounds,
} from './catalog-filters'

const netflix = { provider_id: 8, provider_name: 'Netflix' }
const max = { provider_id: 1899, provider_name: 'Max' }

describe('flatrateProviderKey', () => {
  it('builds an uppercase region key', () => {
    expect(flatrateProviderKey('us', 8)).toBe('US:8')
    expect(flatrateProviderKey('  gb  ', 9)).toBe('GB:9')
    expect(flatrateProviderKey('UK', 8)).toBe('GB:8')
    expect(flatrateProviderKey('gb', 8)).toBe('GB:8')
    expect(flatrateProviderKey('usa', 8)).toBe('US:8')
    expect(flatrateProviderKey(' USA ', 8)).toBe('US:8')
  })

  it('falls back to US when the region is missing or not a two-letter code', () => {
    expect(flatrateProviderKey(undefined, 8)).toBe('US:8')
    expect(flatrateProviderKey(null, 8)).toBe('US:8')
    expect(flatrateProviderKey('', 8)).toBe('US:8')
    expect(flatrateProviderKey('   ', 8)).toBe('US:8')
    expect(flatrateProviderKey(' u ', 8)).toBe('US:8')
    expect(flatrateProviderKey('france', 8)).toBe('US:8')
  })
})

describe('flatrateProviderKeysFromTitleProviders', () => {
  it('keeps flatrate offers from every country, deduped and sorted', () => {
    const providers: TmdbTitleWatchProviders = {
      id: 550,
      results: {
        FR: {
          flatrate: [netflix],
          rent: [{ provider_id: 2, provider_name: 'Apple TV' }],
        },
        GB: {
          link: 'https://www.themoviedb.org/movie/550/watch?locale=GB',
        },
        US: {
          ads: [max],
          buy: [netflix],
          flatrate: [netflix, netflix, max],
          free: [{ provider_id: 3, provider_name: 'Freevee' }],
        },
        us: {
          flatrate: [{ provider_id: 10, provider_name: 'Amazon' }],
        },
      },
    }

    expect(flatrateProviderKeysFromTitleProviders(providers)).toEqual([
      'FR:8',
      'US:8',
      'US:10',
      'US:1899',
    ])
  })

  it('returns an empty list when no country has a flatrate offer', () => {
    expect(
      flatrateProviderKeysFromTitleProviders({
        id: 550,
        results: {
          US: {
            rent: [netflix],
          },
        },
      }),
    ).toEqual([])
  })
})

describe('releaseDateBounds', () => {
  it('returns the first and last day of the selected years', () => {
    expect(releaseDateBounds(1999, 2001)).toEqual({
      max: '2001-12-31',
      min: '1999-01-01',
    })
  })

  it('leaves a missing side null', () => {
    expect(releaseDateBounds(1999, undefined)).toEqual({
      max: null,
      min: '1999-01-01',
    })
    expect(releaseDateBounds(null, 2001)).toEqual({
      max: '2001-12-31',
      min: null,
    })
    expect(releaseDateBounds()).toEqual({ max: null, min: null })
  })

  it('ignores a year that is not an integer from 0 through 9999', () => {
    expect(releaseDateBounds(1999.5, 10000)).toEqual({ max: null, min: null })
  })
})

describe('matchesCatalogFilters', () => {
  const subject = {
    flatrateProviderKeys: ['FR:8', 'US:9'],
    genres: [{ tmdbId: 18 }, { tmdbId: 35 }],
    releaseDate: '1999-06-15',
    runtime: 120,
    voteAverage: 7.5,
  }

  it('matches when no filters are set, including a title with missing fields', () => {
    expect(matchesCatalogFilters(subject, {})).toBe(true)
    expect(matchesCatalogFilters({}, {})).toBe(true)
  })

  it('matches a genre when any selected id is on the title', () => {
    expect(matchesCatalogFilters(subject, { genreIds: [99, 35] })).toBe(true)
    expect(matchesCatalogFilters(subject, { genreIds: [99] })).toBe(false)
    expect(matchesCatalogFilters(subject, { genreIds: [] })).toBe(true)
    expect(matchesCatalogFilters({ genres: null }, { genreIds: [18] })).toBe(false)
  })

  it('matches a release year on inclusive calendar bounds', () => {
    expect(matchesCatalogFilters(subject, { yearMax: 1999, yearMin: 1999 })).toBe(true)
    expect(matchesCatalogFilters({ releaseDate: '1999-01-01' }, { yearMin: 1999 })).toBe(true)
    expect(
      matchesCatalogFilters({ releaseDate: '1999-12-31T00:00:00.000Z' }, { yearMax: 1999 }),
    ).toBe(true)
    expect(matchesCatalogFilters({ releaseDate: '1998-12-31' }, { yearMin: 1999 })).toBe(false)
    expect(matchesCatalogFilters({ releaseDate: '2000-01-01' }, { yearMax: 1999 })).toBe(false)
  })

  it('does not match a missing or unreadable release date once a year bound is set', () => {
    expect(matchesCatalogFilters({ releaseDate: null }, { yearMin: 1999 })).toBe(false)
    expect(matchesCatalogFilters({}, { yearMax: 1999 })).toBe(false)
    expect(matchesCatalogFilters({ releaseDate: 'not-a-date' }, { yearMin: 1999 })).toBe(false)
    expect(matchesCatalogFilters({ releaseDate: '1999-02-31' }, { yearMax: 1999 })).toBe(false)
  })

  it('matches vote average on inclusive bounds', () => {
    expect(matchesCatalogFilters(subject, { ratingMax: 8, ratingMin: 7 })).toBe(true)
    expect(matchesCatalogFilters({ voteAverage: 7 }, { ratingMin: 7 })).toBe(true)
    expect(matchesCatalogFilters({ voteAverage: 8 }, { ratingMax: 8 })).toBe(true)
    expect(matchesCatalogFilters({ voteAverage: 6.9 }, { ratingMin: 7 })).toBe(false)
    expect(matchesCatalogFilters({ voteAverage: 8.1 }, { ratingMax: 8 })).toBe(false)
    expect(matchesCatalogFilters({ voteAverage: 0 }, { ratingMin: 0 })).toBe(true)
  })

  it('does not match a missing vote average once a rating bound is set', () => {
    expect(matchesCatalogFilters({ voteAverage: null }, { ratingMin: 7 })).toBe(false)
    expect(matchesCatalogFilters({}, { ratingMax: 8 })).toBe(false)
  })

  it('matches runtime on inclusive bounds', () => {
    expect(matchesCatalogFilters(subject, { runtimeMax: 130, runtimeMin: 90 })).toBe(true)
    expect(matchesCatalogFilters({ runtime: 90 }, { runtimeMin: 90 })).toBe(true)
    expect(matchesCatalogFilters({ runtime: 130 }, { runtimeMax: 130 })).toBe(true)
    expect(matchesCatalogFilters({ runtime: 89 }, { runtimeMin: 90 })).toBe(false)
    expect(matchesCatalogFilters({ runtime: 0 }, { runtimeMin: 0 })).toBe(true)
  })

  it('does not match a missing runtime once a runtime bound is set', () => {
    expect(matchesCatalogFilters({ runtime: null }, { runtimeMin: 90 })).toBe(false)
    expect(matchesCatalogFilters({}, { runtimeMax: 130 })).toBe(false)
  })

  it('matches a provider when any selected region key is present', () => {
    expect(matchesCatalogFilters(subject, { providerKeys: ['US:8', 'US:9'] })).toBe(true)
    expect(matchesCatalogFilters(subject, { providerKeys: ['US:8'] })).toBe(false)
    expect(matchesCatalogFilters(subject, { providerKeys: [] })).toBe(true)
    expect(matchesCatalogFilters({ flatrateProviderKeys: null }, { providerKeys: ['US:8'] })).toBe(
      false,
    )
  })

  it('matches a USA filter key against a TMDB US offer', () => {
    const providers: TmdbTitleWatchProviders = {
      id: 550,
      results: {
        US: {
          flatrate: [netflix],
        },
      },
    }

    expect(
      matchesCatalogFilters(
        { flatrateProviderKeys: flatrateProviderKeysFromTitleProviders(providers) },
        { providerKeys: [flatrateProviderKey('usa', 8)] },
      ),
    ).toBe(true)
  })

  it('matches a United Kingdom filter key against a TMDB GB offer', () => {
    const providers: TmdbTitleWatchProviders = {
      id: 550,
      results: {
        GB: {
          flatrate: [netflix],
        },
      },
    }

    expect(
      matchesCatalogFilters(
        { flatrateProviderKeys: flatrateProviderKeysFromTitleProviders(providers) },
        { providerKeys: [flatrateProviderKey('UK', 8)] },
      ),
    ).toBe(true)
  })

  it('does not treat the same provider in another region as a match', () => {
    const providers: TmdbTitleWatchProviders = {
      id: 550,
      results: {
        FR: {
          flatrate: [netflix],
        },
        US: {
          rent: [netflix],
        },
      },
    }

    expect(
      matchesCatalogFilters(
        { flatrateProviderKeys: flatrateProviderKeysFromTitleProviders(providers) },
        { providerKeys: [flatrateProviderKey('US', 8)] },
      ),
    ).toBe(false)
  })

  it('requires every active group to match', () => {
    expect(
      matchesCatalogFilters(subject, {
        genreIds: [18],
        providerKeys: ['FR:8'],
        ratingMin: 7,
        runtimeMax: 120,
        yearMin: 1999,
      }),
    ).toBe(true)
    expect(
      matchesCatalogFilters(subject, {
        genreIds: [18],
        providerKeys: ['US:8'],
        yearMin: 1999,
      }),
    ).toBe(false)
    expect(
      matchesCatalogFilters(
        { ...subject, releaseDate: null },
        { genreIds: [18], runtimeMin: 90, yearMin: 1999 },
      ),
    ).toBe(false)
  })
})
