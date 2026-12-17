import type { LibraryItem } from '@plotline/payload-types'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { refreshFlatrateProviderKeys } from '@/features/library/services/ensure-flatrate-provider-keys'
import { getProfileWatchRegionStrict } from '@/features/search/services/get-profile-watch-region'
import { payloadFetch } from '@/lib/payload/payload-fetch'

import { getLibraryItems } from '../get-library-items'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

vi.mock('@/features/library/services/ensure-flatrate-provider-keys', () => ({
  refreshFlatrateProviderKeys: vi.fn(),
}))

vi.mock('@/features/search/services/get-profile-watch-region', () => ({
  getProfileWatchRegionStrict: vi.fn(),
}))

const PROVIDER_QUERY_PAGE_SIZE = 100
const PROVIDER_REFRESH_PAGE_SIZE = 1000

type SearchParams = Record<string, number | string | undefined>

let mediaMatchIds = [11]
let missingMediaIds: number[] = []
let watchlistLibraryItemIds: number[] = []

describe('getLibraryItems', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
    vi.mocked(refreshFlatrateProviderKeys).mockReset()
    vi.mocked(getProfileWatchRegionStrict).mockReset()
    vi.mocked(refreshFlatrateProviderKeys).mockResolvedValue([])
    vi.mocked(getProfileWatchRegionStrict).mockResolvedValue('uk')
    mediaMatchIds = [11]
    missingMediaIds = []
    watchlistLibraryItemIds = []
    installLibraryFetch()
  })

  it('applies catalog filters on the requested page without refreshing providers', async () => {
    const result = await getLibraryItems(
      'user_1',
      { genreIds: [35, 18], ratingMin: 6, yearMin: 1999 },
      { page: 1, pageSize: 24 },
    )

    expect(result).toMatchObject({ limit: 24, page: 1, totalDocs: 40 })
    expect(refreshFlatrateProviderKeys).not.toHaveBeenCalled()
    expect(getProfileWatchRegionStrict).not.toHaveBeenCalled()
    expect(payloadFetch).toHaveBeenCalledTimes(1)
    expect(payloadFetch).toHaveBeenCalledWith(
      '/api/library-items',
      expect.objectContaining({
        clerkUserId: 'user_1',
        searchParams: expect.objectContaining({
          limit: 24,
          page: 1,
          'where[media.genres.tmdbId][in][0]': 18,
          'where[media.genres.tmdbId][in][1]': 35,
          'where[media.releaseDate][greater_than_equal]': '1999-01-01',
          'where[media.voteAverage][greater_than_equal]': 6,
        }),
      }),
    )
  })

  it('limits the page to one catalog media id', async () => {
    await getLibraryItems('user_1', undefined, { mediaId: 11, page: 1, pageSize: 1 })

    expect(payloadFetch).toHaveBeenCalledWith(
      '/api/library-items',
      expect.objectContaining({
        searchParams: expect.objectContaining({
          limit: 1,
          'where[media][in][0]': 11,
        }),
      }),
    )
  })

  it('keeps a catalog media id when a streaming provider filter is also set', async () => {
    mediaMatchIds = [11, 12]

    await getLibraryItems('user_1', { providerIds: [8] }, { mediaId: 12, page: 1, pageSize: 1 })

    expect(libraryFilteredCall()?.[1]?.searchParams).toMatchObject({
      limit: 1,
      page: 1,
      'where[media][in][0]': 12,
    })
    expect(libraryFilteredCall()?.[1]?.searchParams).not.toHaveProperty('where[media][in][1]')
  })

  it('returns an empty page when that catalog media id is not on the selected provider', async () => {
    mediaMatchIds = [11]

    const result = await getLibraryItems(
      'user_1',
      { providerIds: [8] },
      { mediaId: 50, page: 1, pageSize: 1 },
    )

    expect(result).toMatchObject({ docs: [], limit: 1, page: 1, totalDocs: 0, totalPages: 1 })
    expect(libraryFilteredCalls()).toHaveLength(0)
  })

  it('refreshes every library page, including an unpopulated media id, before matching keys', async () => {
    const result = await getLibraryItems(
      'user_1',
      { genreIds: [18], providerIds: [337, 8], yearMin: 2019 },
      { page: 2, pageSize: 24 },
    )

    expect(result).toMatchObject({ docs: [{ id: 7 }], limit: 24, page: 2, totalDocs: 40 })
    expect(getProfileWatchRegionStrict).toHaveBeenCalledWith('user_1')
    expect(refreshCalls().map((call) => call[1]?.searchParams)).toEqual([
      { depth: 1, limit: PROVIDER_REFRESH_PAGE_SIZE, page: 1 },
      { depth: 1, limit: PROVIDER_REFRESH_PAGE_SIZE, page: 2 },
    ])
    expect(hydrationCalls()[0]?.[1]?.searchParams).toMatchObject({
      depth: 0,
      'where[id][in][0]': 99,
    })
    expect(refreshFlatrateProviderKeys).toHaveBeenCalledWith('user_1', [
      {
        id: 11,
        mediaType: 'movie',
        tmdbId: 550,
        watchProvidersSyncedAt: null,
      },
      {
        id: 12,
        mediaType: 'tv',
        tmdbId: 1396,
        watchProvidersSyncedAt: '2020-01-01T00:00:00.000Z',
      },
      {
        id: 99,
        mediaType: 'movie',
        tmdbId: 680,
        watchProvidersSyncedAt: null,
      },
    ])
    expect(callOrderOf(hydrationCalls()[0])).toBeLessThan(ensureCallOrder())
    expect(ensureCallOrder()).toBeLessThan(callOrderOf(flatrateMediaCalls()[0]))
    expect(callOrderOf(flatrateMediaCalls()[0])).toBeLessThan(libraryFilteredCallOrder())
    expect(flatrateMediaCalls()[0]?.[1]?.searchParams).toMatchObject({
      depth: 0,
      'where[flatrateProviderKeys][in][0]': 'GB:8',
      'where[flatrateProviderKeys][in][1]': 'GB:337',
      'where[id][in][0]': 11,
      'where[id][in][1]': 12,
      'where[id][in][2]': 99,
    })
    expect(libraryFilteredCall()?.[1]?.searchParams).toMatchObject({
      limit: 24,
      page: 2,
      'where[media.genres.tmdbId][in][0]': 18,
      'where[media.releaseDate][greater_than_equal]': '2019-01-01',
      'where[media][in][0]': 11,
    })
    expect(libraryFilteredCall()?.[1]?.searchParams).not.toHaveProperty(
      'where[media.flatrateProviderKeys][in][0]',
    )
  })

  it('can match a library row whose media relation is only an id', async () => {
    mediaMatchIds = [99]

    const result = await getLibraryItems('user_1', { providerIds: [8] })

    expect(result.docs).toEqual([{ id: 7 }])
    expect(libraryFilteredCall()?.[1]?.searchParams).toMatchObject({
      'where[media][in][0]': 99,
    })
  })

  it('splits a large streaming match across library queries and pages the merged rows', async () => {
    mediaMatchIds = Array.from({ length: 150 }, (_, index) => index + 1)

    const result = await getLibraryItems('user_1', { providerIds: [8] }, { page: 2, pageSize: 1 })
    const filtered = libraryFilteredCalls()
    const [firstChunk, secondChunk] = filtered

    expect(filtered).toHaveLength(2)
    expect(inValues(firstChunk?.[1]?.searchParams, 'media')).toEqual(
      Array.from({ length: PROVIDER_QUERY_PAGE_SIZE }, (_, index) => index + 1),
    )
    expect(inValues(secondChunk?.[1]?.searchParams, 'media')).toEqual(
      Array.from({ length: 50 }, (_, index) => index + PROVIDER_QUERY_PAGE_SIZE + 1),
    )
    expect(firstChunk?.[1]?.searchParams).toMatchObject({
      limit: PROVIDER_QUERY_PAGE_SIZE,
      page: 1,
    })
    expect(secondChunk?.[1]?.searchParams).toMatchObject({
      limit: PROVIDER_QUERY_PAGE_SIZE,
      page: 1,
    })
    expect(result).toMatchObject({
      docs: [{ id: 7 }],
      limit: 1,
      page: 2,
      totalDocs: 2,
      totalPages: 2,
    })
  })

  it('returns an empty page when no library title has the provider', async () => {
    mediaMatchIds = []

    const result = await getLibraryItems('user_1', { providerIds: [8] })

    expect(result).toMatchObject({ docs: [], limit: 24, page: 1, totalDocs: 0, totalPages: 1 })
    expect(libraryFilteredCalls()).toHaveLength(0)
    expect(refreshFlatrateProviderKeys).toHaveBeenCalled()
  })

  it('rejects and skips the filtered query when the provider refresh cannot run', async () => {
    vi.mocked(refreshFlatrateProviderKeys).mockRejectedValue(new Error('TMDB is not configured'))

    await expect(getLibraryItems('user_1', { providerIds: [8] })).rejects.toThrow(
      'TMDB is not configured',
    )
    expect(libraryFilteredCalls()).toHaveLength(0)
    expect(flatrateMediaCalls()).toHaveLength(0)
  })

  it('returns an empty page when an include watchlist matches nothing even if streaming lookup rejects', async () => {
    vi.mocked(refreshFlatrateProviderKeys).mockRejectedValue(new Error('TMDB is not configured'))
    vi.mocked(getProfileWatchRegionStrict).mockRejectedValue(new Error('profiles down'))

    const result = await getLibraryItems('user_1', { providerIds: [8], watchlistIds: [4] })

    expect(result).toEqual({
      docs: [],
      limit: 24,
      page: 1,
      totalDocs: 0,
      totalPages: 1,
    })
    expect(libraryFilteredCalls()).toHaveLength(0)
  })

  it('rejects a streaming filter when the watchlist include still has matching titles', async () => {
    watchlistLibraryItemIds = [7]
    vi.mocked(refreshFlatrateProviderKeys).mockRejectedValue(new Error('TMDB is not configured'))

    await expect(
      getLibraryItems('user_1', { providerIds: [8], watchlistIds: [4] }),
    ).rejects.toThrow('TMDB is not configured')
    expect(libraryFilteredCalls()).toHaveLength(0)
  })

  it('rejects a streaming filter when the watchlist filter excludes titles', async () => {
    vi.mocked(refreshFlatrateProviderKeys).mockRejectedValue(new Error('TMDB is not configured'))

    await expect(
      getLibraryItems('user_1', { onWatchlist: false, providerIds: [8] }),
    ).rejects.toThrow('TMDB is not configured')
  })

  it('logs a title that failed to refresh and still returns the filtered page', async () => {
    const titleError = new Error('TMDB 404')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    vi.mocked(refreshFlatrateProviderKeys).mockResolvedValue([titleError])

    try {
      const result = await getLibraryItems('user_1', { providerIds: [8] })

      expect(result.docs).toEqual([{ id: 7 }])
      expect(flatrateMediaCalls()).toHaveLength(1)
      expect(libraryFilteredCalls()).toHaveLength(1)
      expect(errorSpy).toHaveBeenCalledWith(expect.any(String), titleError)
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('rejects when an unpopulated media row cannot be loaded', async () => {
    missingMediaIds = [99]

    await expect(getLibraryItems('user_1', { providerIds: [8] })).rejects.toThrow(
      'Media 99 was not found',
    )
    expect(refreshFlatrateProviderKeys).not.toHaveBeenCalled()
    expect(flatrateMediaCalls()).toHaveLength(0)
    expect(libraryFilteredCalls()).toHaveLength(0)
  })

  it('does not query streaming keys when the profile region cannot be loaded', async () => {
    vi.mocked(getProfileWatchRegionStrict).mockRejectedValue(new Error('profiles down'))

    await expect(getLibraryItems('user_1', { providerIds: [8] })).rejects.toThrow('profiles down')
    expect(flatrateMediaCalls()).toHaveLength(0)
    expect(libraryFilteredCalls()).toHaveLength(0)
    expect(searchParamValues()).not.toContain('US:8')
  })
})

function callOrderOf(call: unknown): number {
  const calls = vi.mocked(payloadFetch).mock.calls
  const index = calls.indexOf(call as (typeof calls)[number])
  const order = vi.mocked(payloadFetch).mock.invocationCallOrder[index]

  if (index < 0 || order == null) {
    throw new Error('call was not made')
  }

  return order
}

function catalogRow(id: number) {
  if (id === 11) {
    return { id: 11, mediaType: 'movie' as const, tmdbId: 550, watchProvidersSyncedAt: null }
  }

  if (id === 12) {
    return {
      id: 12,
      mediaType: 'tv' as const,
      tmdbId: 1396,
      watchProvidersSyncedAt: '2020-01-01T00:00:00.000Z',
    }
  }

  if (id === 99) {
    return { id: 99, mediaType: 'movie' as const, tmdbId: 680, watchProvidersSyncedAt: null }
  }

  return { id, mediaType: 'movie' as const, tmdbId: id, watchProvidersSyncedAt: null }
}

function ensureCallOrder(): number {
  const order = vi.mocked(refreshFlatrateProviderKeys).mock.invocationCallOrder[0]

  if (order == null) {
    throw new Error('refreshFlatrateProviderKeys was not called')
  }

  return order
}

function flatrateMediaCalls() {
  return mediaCalls().filter((call) => hasFlatrateFilter(call[1]?.searchParams))
}

function hasFlatrateFilter(searchParams: SearchParams | undefined): boolean {
  return Object.keys(searchParams ?? {}).some((key) =>
    key.startsWith('where[flatrateProviderKeys]'),
  )
}

function hasWhere(searchParams: SearchParams | undefined): boolean {
  return Object.keys(searchParams ?? {}).some((key) => key.startsWith('where['))
}

function hydrationCalls() {
  return mediaCalls().filter((call) => !hasFlatrateFilter(call[1]?.searchParams))
}

function installLibraryFetch() {
  vi.mocked(payloadFetch).mockImplementation(async (path, init) => {
    const searchParams = init?.searchParams ?? {}
    const page = Number(searchParams.page ?? 1)

    if (path === '/api/watchlist-memberships') {
      return {
        docs: watchlistLibraryItemIds.map((id) => ({ libraryItem: id })),
        hasNextPage: false,
        hasPrevPage: false,
        limit: Number(searchParams.limit ?? 1000),
        nextPage: null,
        page: 1,
        pagingCounter: 1,
        prevPage: null,
        totalDocs: watchlistLibraryItemIds.length,
        totalPages: 1,
      }
    }

    if (path === '/api/media') {
      return mediaPayload(searchParams)
    }

    if (path !== '/api/library-items') {
      throw new Error(`Unexpected payload path ${String(path)}`)
    }

    if (hasWhere(searchParams)) {
      return {
        docs: [{ id: 7 }],
        hasNextPage: false,
        hasPrevPage: Number(searchParams.page) > 1,
        limit: Number(searchParams.limit),
        nextPage: null,
        page: Number(searchParams.page),
        pagingCounter: 1,
        prevPage: null,
        totalDocs: 40,
        totalPages: 2,
      }
    }

    if (page === 1) {
      return {
        docs: [
          libraryItem(
            {
              id: 11,
              mediaType: 'movie',
              tmdbId: 550,
              watchProvidersSyncedAt: null,
            },
            1,
          ),
          libraryItem(99, 3),
        ],
        hasNextPage: true,
        hasPrevPage: false,
        limit: PROVIDER_REFRESH_PAGE_SIZE,
        nextPage: 2,
        page: 1,
        pagingCounter: 1,
        prevPage: null,
        totalDocs: 1500,
        totalPages: 15,
      }
    }

    if (page === 2) {
      return {
        docs: [
          libraryItem(
            {
              id: 12,
              mediaType: 'tv',
              tmdbId: 1396,
              watchProvidersSyncedAt: '2020-01-01T00:00:00.000Z',
            },
            2,
          ),
        ],
        hasNextPage: false,
        hasPrevPage: true,
        limit: PROVIDER_REFRESH_PAGE_SIZE,
        nextPage: null,
        page: 2,
        pagingCounter: 101,
        prevPage: 1,
        totalDocs: 1500,
        totalPages: 15,
      }
    }

    throw new Error(`Unexpected library page ${page}`)
  })
}

function inValues(searchParams: SearchParams | undefined, field: string): number[] {
  const pattern = new RegExp(`^where\\[${field}\\]\\[in\\]\\[(\\d+)\\]$`)

  return Object.entries(searchParams ?? {})
    .flatMap(([key, value]) => {
      const match = pattern.exec(key)

      if (match == null || value == null) {
        return []
      }

      return [{ index: Number(match[1]), value: Number(value) }]
    })
    .sort((left, right) => left.index - right.index)
    .map((entry) => entry.value)
}

function libraryFilteredCall() {
  return libraryFilteredCalls()[0]
}

function libraryFilteredCallOrder(): number {
  const calls = vi.mocked(payloadFetch).mock.calls
  const filteredIndex = calls.findIndex(
    (call) => call[0] === '/api/library-items' && hasWhere(call[1]?.searchParams),
  )
  const order = vi.mocked(payloadFetch).mock.invocationCallOrder[filteredIndex]

  if (filteredIndex < 0 || order == null) {
    throw new Error('filtered library query was not called')
  }

  return order
}

function libraryFilteredCalls() {
  return vi
    .mocked(payloadFetch)
    .mock.calls.filter(
      (call) => call[0] === '/api/library-items' && hasWhere(call[1]?.searchParams),
    )
}

function libraryItem(
  media:
    | {
        id: number
        mediaType: 'movie' | 'tv'
        tmdbId: number
        watchProvidersSyncedAt?: null | string
      }
    | number,
  id: number,
): LibraryItem {
  return { id, media } as LibraryItem
}

function mediaCalls() {
  return vi.mocked(payloadFetch).mock.calls.filter((call) => call[0] === '/api/media')
}

function mediaPayload(searchParams: SearchParams) {
  const page = Number(searchParams.page ?? 1)
  const docs = hasFlatrateFilter(searchParams)
    ? mediaMatchIds.map((id) => ({ id }))
    : inValues(searchParams, 'id')
        .filter((id) => !missingMediaIds.includes(id))
        .map((id) => catalogRow(id))

  return {
    docs,
    hasNextPage: false,
    hasPrevPage: page > 1,
    limit: Number(searchParams.limit),
    nextPage: null,
    page,
    pagingCounter: 1,
    prevPage: null,
    totalDocs: docs.length,
    totalPages: 1,
  }
}

function refreshCalls() {
  return vi.mocked(payloadFetch).mock.calls.filter((call) => !hasWhere(call[1]?.searchParams))
}

function searchParamValues(): Array<number | string> {
  return vi
    .mocked(payloadFetch)
    .mock.calls.flatMap((call) =>
      Object.values(call[1]?.searchParams ?? {}).filter((value) => value != null),
    )
}
