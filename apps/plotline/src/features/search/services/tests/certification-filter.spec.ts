import type { TmdbClient, TmdbSearchResponse } from '@plotline/shared/tmdb'

import { describe, expect, it, vi } from 'vitest'

import { browseTmdb } from '../browse'
import {
  CERTIFICATION_SELECT_ANY,
  certificationBadgeLabel,
  certificationBoundSelectChoice,
  certificationBoundsError,
  certificationDiscoverParams,
  certificationFilterError,
  discoverFiltersForCertificationList,
  type MovieCertification,
  movieCertificationQueryState,
  movieCertificationsForRegion,
  parseCertificationToken,
  placeholderMovieCertifications,
  shouldClearCertificationBounds,
} from '../certification-filter'
import { parseSearchFilters } from '../search-filters'

const US_CERTIFICATIONS: MovieCertification[] = [
  { certification: 'G', order: 1 },
  { certification: 'PG', order: 2 },
  { certification: 'PG-13', order: 3 },
  { certification: 'R', order: 4 },
  { certification: 'NC-17', order: 5 },
]

describe('movieCertificationsForRegion', () => {
  it('drops NR and sorts the remaining codes by TMDB order', () => {
    const certifications = movieCertificationsForRegion(
      {
        US: [
          { certification: 'R', order: 4 },
          { certification: 'NR', order: 0 },
          { certification: 'PG', order: 2 },
          { certification: 'G', order: 1 },
        ],
      },
      'us',
    )

    expect(certifications.map((item) => item.certification)).toEqual(['G', 'PG', 'R'])
  })

  it('returns an empty list when the country is missing', () => {
    expect(movieCertificationsForRegion({ US: US_CERTIFICATIONS }, 'GB')).toEqual([])
  })
})

const EMPTY_PAGE: TmdbSearchResponse = {
  page: 1,
  results: [],
  total_pages: 0,
  total_results: 0,
}

describe('parseSearchFilters certifications', () => {
  it('reads movie certification bounds and drops NR', () => {
    expect(
      parseSearchFilters(new URLSearchParams('certificationMin=PG&certificationMax=NR')),
    ).toMatchObject({
      certificationMax: undefined,
      certificationMin: 'PG',
    })
  })
})

describe('browseTmdb certifications', () => {
  it('sends an exact movie certification and skips the filter for TV', async () => {
    const client = {
      discoverMovie: vi.fn().mockResolvedValue(EMPTY_PAGE),
      discoverTv: vi.fn().mockResolvedValue(EMPTY_PAGE),
      searchMovies: vi.fn().mockResolvedValue(EMPTY_PAGE),
      searchTv: vi.fn().mockResolvedValue(EMPTY_PAGE),
    }
    const filters = { certificationMax: 'PG-13', certificationMin: 'PG-13' }

    await browseTmdb(
      client as unknown as TmdbClient,
      'discover',
      '',
      'movie',
      filters,
      'popularity',
      1,
      'US',
    )
    await browseTmdb(
      client as unknown as TmdbClient,
      'discover',
      '',
      'tv',
      filters,
      'popularity',
      1,
      'US',
    )

    expect(client.discoverMovie).toHaveBeenCalledWith(1, {
      certification: 'PG-13',
      certification_country: 'US',
      sort_by: 'popularity.desc',
    })
    expect(client.discoverTv).toHaveBeenCalledWith(1, {
      sort_by: 'popularity.desc',
    })
  })
})

describe('parseCertificationToken', () => {
  it('keeps a rating token and drops blank, NR, and unsafe text', () => {
    expect(parseCertificationToken(' PG-13 ')).toBe('PG-13')
    expect(parseCertificationToken('MA15+')).toBe('MA15+')
    expect(parseCertificationToken(' Restricted Screening ')).toBe('Restricted Screening')
    expect(parseCertificationToken('M/PG')).toBe('M/PG')
    expect(parseCertificationToken('x'.repeat(33))).toBeUndefined()
    expect(parseCertificationToken('NR')).toBeUndefined()
    expect(parseCertificationToken('nr')).toBeUndefined()
    expect(parseCertificationToken('')).toBeUndefined()
    expect(parseCertificationToken('PG-13;drop')).toBeUndefined()
    expect(parseCertificationToken(null)).toBeUndefined()
  })
})

describe('certificationDiscoverParams', () => {
  it('sends an exact certification when both bounds match', () => {
    expect(
      certificationDiscoverParams('movie', { certificationMax: 'R', certificationMin: 'R' }, 'US'),
    ).toEqual({
      certification: 'R',
      certification_country: 'US',
    })
  })

  it('sends a range when the bounds differ', () => {
    expect(
      certificationDiscoverParams(
        'movie',
        { certificationMax: 'PG-13', certificationMin: 'PG' },
        'US',
      ),
    ).toEqual({
      certification_country: 'US',
      'certification.gte': 'PG',
      'certification.lte': 'PG-13',
    })
  })

  it('sends only the bound that was chosen', () => {
    expect(certificationDiscoverParams('movie', { certificationMax: 'PG-13' }, 'US')).toEqual({
      certification_country: 'US',
      'certification.lte': 'PG-13',
    })
    expect(certificationDiscoverParams('movie', { certificationMin: 'R' }, 'US')).toEqual({
      certification_country: 'US',
      'certification.gte': 'R',
    })
  })

  it('omits certification params for TV and for an empty movie selection', () => {
    const bounds = { certificationMax: 'PG-13', certificationMin: 'PG' }

    expect(certificationDiscoverParams('tv', bounds, 'US')).toEqual({})
    expect(certificationDiscoverParams('movie', {}, 'US')).toEqual({})
  })
})

describe('certificationBoundSelectChoice', () => {
  it('shows Any only when the draft bound is unset', () => {
    expect(certificationBoundSelectChoice(undefined)).toEqual({
      label: 'Any',
      value: CERTIFICATION_SELECT_ANY,
    })
    expect(certificationBoundSelectChoice('12A')).toEqual({
      label: '12A',
      value: '12A',
    })
  })
})

describe('discoverFiltersForCertificationList', () => {
  const filters = { certificationMin: 'PG-13', genreIds: [18] }

  it('omits certification bounds while the list is still loading and keeps other filters', () => {
    expect(discoverFiltersForCertificationList(filters, [], false)).toEqual({
      genreIds: [18],
    })
  })

  it('sends bounds once the loaded list contains them', () => {
    expect(discoverFiltersForCertificationList(filters, US_CERTIFICATIONS, true)).toBe(filters)
  })

  it('omits a code the loaded list does not offer', () => {
    expect(
      discoverFiltersForCertificationList(
        { certificationMin: '12A', genreIds: [18] },
        US_CERTIFICATIONS,
        true,
      ),
    ).toEqual({
      genreIds: [18],
    })
  })
})

describe('movieCertificationQueryState', () => {
  const data = { certifications: US_CERTIFICATIONS, region: 'US' }

  it('waits for the first response', () => {
    expect(movieCertificationQueryState(undefined, 'US')).toEqual({
      certifications: [],
      isListReady: false,
      region: undefined,
      shouldRefreshWatchRegion: false,
    })
  })

  it('keeps a list that matches the watch region', () => {
    expect(movieCertificationQueryState(data, 'US')).toMatchObject({
      isListReady: true,
      region: 'US',
      shouldRefreshWatchRegion: false,
    })
  })

  it('shows a newer profile region and asks watch providers to refresh', () => {
    expect(movieCertificationQueryState({ ...data, region: 'GB' }, 'US')).toMatchObject({
      isListReady: true,
      region: 'GB',
      shouldRefreshWatchRegion: true,
    })
  })

  it('shows the response before watch providers have a region', () => {
    expect(movieCertificationQueryState(data, undefined)).toMatchObject({
      isListReady: true,
      shouldRefreshWatchRegion: false,
    })
  })
})

describe('placeholderMovieCertifications', () => {
  const previous = { certifications: US_CERTIFICATIONS, region: 'US' }

  it('keeps the previous list for the same region and drops a different country', () => {
    expect(placeholderMovieCertifications(previous, 'US')).toBe(previous)
    expect(placeholderMovieCertifications(previous, undefined)).toBe(previous)
    expect(placeholderMovieCertifications(previous, 'GB')).toBeUndefined()
    expect(placeholderMovieCertifications(undefined, 'US')).toBeUndefined()
  })
})

describe('certificationBadgeLabel', () => {
  it('describes an exact rating, a ceiling, a floor, and a span', () => {
    expect(certificationBadgeLabel({ certificationMax: 'PG-13', certificationMin: 'PG-13' })).toBe(
      'PG-13',
    )
    expect(certificationBadgeLabel({ certificationMax: 'PG-13' })).toBe('Up to PG-13')
    expect(certificationBadgeLabel({ certificationMin: 'R' })).toBe('R and above')
    expect(certificationBadgeLabel({ certificationMax: 'R', certificationMin: 'PG' })).toBe('PG–R')
    expect(certificationBadgeLabel({})).toBeNull()
  })
})

describe('certificationFilterError', () => {
  it('rejects a selection when the country list is empty', () => {
    expect(certificationFilterError({ certificationMin: 'PG' }, [])).toBe(
      'Content ratings are not available for your region.',
    )
    expect(certificationFilterError({}, [])).toBeNull()
  })

  it('uses country order when the list is loaded', () => {
    expect(
      certificationFilterError(
        { certificationMax: 'PG', certificationMin: 'NC-17' },
        US_CERTIFICATIONS,
      ),
    ).toBe('Minimum content rating must be less than or equal to maximum.')
  })
})

describe('shouldClearCertificationBounds', () => {
  it('keeps an empty selection and keeps bounds while the list is held', () => {
    expect(shouldClearCertificationBounds({}, [], false)).toBe(false)
    expect(shouldClearCertificationBounds({ certificationMin: 'PG-13' }, [], true)).toBe(false)
  })

  it('keeps bounds on a held list even when a loaded list would not offer the code', () => {
    // A failed refetch or a switch to TV holds the bounds instead of discarding them.
    expect(
      shouldClearCertificationBounds({ certificationMin: '12A' }, US_CERTIFICATIONS, true),
    ).toBe(false)
  })

  it('drops bounds when the settled list is empty', () => {
    expect(shouldClearCertificationBounds({ certificationMin: 'PG-13' }, [], false)).toBe(true)
  })

  it('drops a code the loaded list does not offer and keeps one it does', () => {
    expect(
      shouldClearCertificationBounds({ certificationMin: '12A' }, US_CERTIFICATIONS, false),
    ).toBe(true)
    expect(
      shouldClearCertificationBounds(
        { certificationMax: 'PG-13', certificationMin: 'PG' },
        US_CERTIFICATIONS,
        false,
      ),
    ).toBe(false)
  })
})

describe('certificationBoundsError', () => {
  it('allows a span that is in order even when the codes sort the other way alphabetically', () => {
    expect(
      certificationBoundsError(
        { certificationMax: 'NC-17', certificationMin: 'PG' },
        US_CERTIFICATIONS,
      ),
    ).toBeNull()
  })

  it('rejects a minimum that is stricter than the maximum', () => {
    expect(
      certificationBoundsError(
        { certificationMax: 'PG', certificationMin: 'NC-17' },
        US_CERTIFICATIONS,
      ),
    ).toBe('Minimum content rating must be less than or equal to maximum.')
  })

  it('rejects a code that is not in the country list', () => {
    expect(certificationBoundsError({ certificationMin: '12A' }, US_CERTIFICATIONS)).toBe(
      'Choose a content rating from the list.',
    )
  })
})
