import type { LibraryItem, Media, WatchlistMembership } from '@plotline/payload-types'

import { describe, expect, it } from 'vitest'

import { providerKeysByMediaId } from '../fetch-watchlist-watch-providers'
import { filterWatchlistMemberships } from '../filter-watchlist-memberships'

describe('filterWatchlistMemberships', () => {
  it('returns every membership when no filter is active and does not mutate the input', () => {
    const rows = [membership({ id: 1 }), membership({ id: 2, status: 'planned' })]
    const originalIds = rows.map((row) => row.id)

    expect(filterWatchlistMemberships(rows, {}).map((row) => row.id)).toEqual([1, 2])
    expect(filterWatchlistMemberships(rows, { genreIds: [], providerIds: [], statuses: [] })).toEqual(
      rows,
    )
    expect(rows.map((row) => row.id)).toEqual(originalIds)
  })

  it('matches any selected library status and drops a row with no library item', () => {
    const rows = [
      membership({ id: 1, status: 'watching' }),
      membership({ id: 2, status: 'planned' }),
      membership({ id: 3, status: 'completed' }),
      membership({ id: 4, libraryItem: 'missing' }),
    ]

    expect(
      filterWatchlistMemberships(rows, { statuses: ['planned', 'completed'] }).map((row) => row.id),
    ).toEqual([2, 3])
  })

  it('matches any selected media type and drops a row with no media', () => {
    const rows = [
      membership({ id: 1, mediaType: 'movie' }),
      membership({ id: 2, mediaType: 'tv' }),
      membership({ id: 3, media: 'missing' }),
    ]

    expect(filterWatchlistMemberships(rows, { mediaTypes: ['tv'] }).map((row) => row.id)).toEqual([
      2,
    ])
  })

  it('matches a genre when any selected id is on the title', () => {
    const rows = [
      membership({ genres: [{ name: 'Drama', tmdbId: 18 }], id: 1 }),
      membership({
        genres: [
          { name: 'Comedy', tmdbId: 35 },
          { name: 'Drama', tmdbId: 18 },
        ],
        id: 2,
      }),
      membership({ genres: [{ name: 'Comedy', tmdbId: 35 }], id: 3 }),
      membership({ genres: null, id: 4 }),
    ]

    expect(filterWatchlistMemberships(rows, { genreIds: [18, 99] }).map((row) => row.id)).toEqual([
      1, 2,
    ])
  })

  it('matches an inclusive release year and drops a missing or out-of-range date', () => {
    const rows = [
      membership({ id: 1, releaseDate: '1999-01-01' }),
      membership({ id: 2, releaseDate: '1999-12-31' }),
      membership({ id: 3, releaseDate: '1998-12-31' }),
      membership({ id: 4, releaseDate: '2000-01-01' }),
      membership({ id: 5, releaseDate: null }),
    ]

    expect(
      filterWatchlistMemberships(rows, { yearMax: 1999, yearMin: 1999 }).map((row) => row.id),
    ).toEqual([1, 2])
  })

  it('matches an inclusive rating and drops a missing vote average', () => {
    const rows = [
      membership({ id: 1, voteAverage: 7 }),
      membership({ id: 2, voteAverage: 8 }),
      membership({ id: 3, voteAverage: 6.9 }),
      membership({ id: 4, voteAverage: 8.1 }),
      membership({ id: 5, voteAverage: null }),
    ]

    expect(
      filterWatchlistMemberships(rows, { ratingMax: 8, ratingMin: 7 }).map((row) => row.id),
    ).toEqual([1, 2])
  })

  it('matches an inclusive runtime and drops a missing runtime', () => {
    const rows = [
      membership({ id: 1, runtime: 90 }),
      membership({ id: 2, runtime: 130 }),
      membership({ id: 3, runtime: 89 }),
      membership({ id: 4, runtime: 131 }),
      membership({ id: 5, runtime: null }),
    ]

    expect(
      filterWatchlistMemberships(rows, { runtimeMax: 130, runtimeMin: 90 }).map((row) => row.id),
    ).toEqual([1, 2])
  })

  it('keeps unsynced titles until the caller passes a snapshot, then uses only that snapshot', () => {
    const onNetflix = membership({
      flatrateProviderKeys: ['US:8'],
      id: 1,
      mediaId: 11,
    })
    const onlyInBritain = membership({
      flatrateProviderKeys: null,
      id: 2,
      mediaId: 12,
    })
    const coldCache = membership({
      flatrateProviderKeys: ['US:8'],
      id: 3,
      mediaId: 13,
    })
    const rows = [onNetflix, onlyInBritain, coldCache]
    const filters = { providerIds: [8] }

    expect(filterWatchlistMemberships(rows, filters).map((row) => row.id)).toEqual([1, 2, 3])
    expect(
      filterWatchlistMemberships(rows, filters, {
        providerKeysByMediaId: new Map(),
        providerRegion: 'US',
      }).map((row) => row.id),
    ).toEqual([])
    expect(
      filterWatchlistMemberships(rows, filters, {
        providerKeysByMediaId: new Map([
          [11, ['US:8']],
          [12, ['GB:8']],
          [13, ['GB:8', 'US:9']],
        ]),
        providerRegion: 'US',
      }).map((row) => row.id),
    ).toEqual([1])
    expect(
      filterWatchlistMemberships(rows, filters, {
        providerKeysByMediaId: new Map([[12, ['GB:8']]]),
        providerRegion: 'GB',
      }).map((row) => row.id),
    ).toEqual([2])
  })

  it('requires every active filter to match', () => {
    const match = membership({
      genres: [{ name: 'Drama', tmdbId: 18 }],
      id: 1,
      mediaId: 11,
      mediaType: 'movie',
      releaseDate: '1999-06-15',
      runtime: 120,
      status: 'watching',
      voteAverage: 8,
    })
    const wrongStatus = membership({ id: 2, mediaId: 12, status: 'planned' })
    const wrongType = membership({ id: 3, mediaId: 13, mediaType: 'tv' })
    const wrongGenre = membership({
      genres: [{ name: 'Comedy', tmdbId: 35 }],
      id: 4,
      mediaId: 14,
    })
    const wrongYear = membership({ id: 5, mediaId: 15, releaseDate: '1980-01-01' })
    const wrongRating = membership({ id: 6, mediaId: 16, voteAverage: 2 })
    const wrongRuntime = membership({ id: 7, mediaId: 17, runtime: 10 })
    const wrongProvider = membership({ id: 8, mediaId: 18 })
    const missingMedia = membership({ id: 9, media: 'missing' })

    expect(
      filterWatchlistMemberships(
        [
          match,
          wrongStatus,
          wrongType,
          wrongGenre,
          wrongYear,
          wrongRating,
          wrongRuntime,
          wrongProvider,
          missingMedia,
        ],
        {
          genreIds: [18],
          mediaTypes: ['movie'],
          providerIds: [8],
          ratingMax: 9,
          ratingMin: 7,
          runtimeMax: 130,
          runtimeMin: 90,
          statuses: ['watching'],
          yearMax: 1999,
          yearMin: 1999,
        },
        {
          providerKeysByMediaId: new Map([
            [11, ['US:8', 'GB:9']],
            [12, ['US:8']],
            [13, ['US:8']],
            [14, ['US:8']],
            [15, ['US:8']],
            [16, ['US:8']],
            [17, ['US:8']],
            [18, ['GB:8']],
          ]),
          providerRegion: 'US',
        },
      ).map((row) => row.id),
    ).toEqual([1])
  })

  it('drops a row whose media fields are missing once that filter is set', () => {
    const bare = membership({
      genres: null,
      id: 1,
      releaseDate: null,
      runtime: null,
      voteAverage: null,
    })
    const noLibraryItem = membership({ id: 2, libraryItem: 'missing' })

    expect(filterWatchlistMemberships([bare], { yearMin: 1999 })).toEqual([])
    expect(filterWatchlistMemberships([bare], { ratingMin: 7 })).toEqual([])
    expect(filterWatchlistMemberships([bare], { runtimeMin: 90 })).toEqual([])
    expect(filterWatchlistMemberships([bare], { genreIds: [18] })).toEqual([])
    expect(filterWatchlistMemberships([bare], { statuses: ['watching'] }).map((row) => row.id)).toEqual(
      [1],
    )
    expect(filterWatchlistMemberships([noLibraryItem], { statuses: ['watching'] })).toEqual([])
    expect(filterWatchlistMemberships([noLibraryItem], { mediaTypes: ['movie'] })).toEqual([])
    expect(
      filterWatchlistMemberships([noLibraryItem], { providerIds: [8] }, { providerKeysByMediaId: new Map() }),
    ).toEqual([])
    expect(filterWatchlistMemberships([noLibraryItem], {})).toEqual([noLibraryItem])
  })
})

describe('providerKeysByMediaId', () => {
  it('keeps numeric media ids and treats a null list as no offers', () => {
    expect(
      providerKeysByMediaId({
        '11': ['US:8'],
        '12': null,
        skipped: ['GB:8'],
      }),
    ).toEqual(
      new Map<number, readonly string[]>([
        [11, ['US:8']],
        [12, []],
      ]),
    )
  })
})

function membership({
  flatrateProviderKeys = null,
  genres = [{ name: 'Drama', tmdbId: 18 }],
  id,
  libraryItem = 'populated',
  media = 'populated',
  mediaId = id + 200,
  mediaType = 'movie',
  releaseDate = '1999-06-15',
  runtime = 120,
  status = 'watching',
  voteAverage = 8,
}: {
  flatrateProviderKeys?: null | string[]
  genres?: { name: string; tmdbId: number }[] | null
  id: number
  libraryItem?: 'missing' | 'populated'
  media?: 'missing' | 'populated'
  mediaId?: number
  mediaType?: Media['mediaType']
  releaseDate?: null | string
  runtime?: null | number
  status?: LibraryItem['status']
  voteAverage?: null | number
}): WatchlistMembership {
  if (libraryItem === 'missing') {
    return {
      addedAt: '2026-03-04T15:00:00.000Z',
      id,
      libraryItem: id,
      sortOrder: id,
      watchlist: 1,
    } as WatchlistMembership
  }

  return {
    addedAt: '2026-03-04T15:00:00.000Z',
    id,
    libraryItem: {
      id: id + 100,
      media:
        media === 'missing'
          ? mediaId
          : ({
              flatrateProviderKeys,
              genres,
              id: mediaId,
              mediaType,
              releaseDate,
              runtime,
              title: `Title ${id}`,
              tmdbId: id,
              voteAverage,
            } as Media),
      status,
    } as LibraryItem,
    sortOrder: id,
    watchlist: 1,
  } as WatchlistMembership
}
