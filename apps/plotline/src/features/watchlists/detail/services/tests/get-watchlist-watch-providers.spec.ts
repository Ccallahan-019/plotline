import type { Media, Watchlist, WatchlistMembership } from '@plotline/payload-types'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { refreshFlatrateProviderKeys } from '@/features/library/services/ensure-flatrate-provider-keys'
import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

import { getWatchlistWatchProviders } from '../get-watchlist-watch-providers'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

vi.mock('@/features/library/services/ensure-flatrate-provider-keys', () => ({
  refreshFlatrateProviderKeys: vi.fn(),
}))

type SearchParams = Record<string, number | string | undefined>

let memberships: WatchlistMembership[] = []
let missingSnapshot = false
let missingKeys = false
let watchlist: null | Watchlist = watchlistRow()

describe('getWatchlistWatchProviders', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
    vi.mocked(refreshFlatrateProviderKeys).mockReset()
    vi.mocked(refreshFlatrateProviderKeys).mockResolvedValue([])
    memberships = []
    missingSnapshot = false
    missingKeys = false
    watchlist = watchlistRow()
    vi.mocked(payloadFetch).mockImplementation(async (path, init) => {
      if (path === '/api/watchlists') {
        return page(watchlist ? [watchlist] : [])
      }

      if (path === '/api/watchlist-memberships') {
        return page(memberships)
      }

      if (path === '/api/media') {
        return page(mediaDocs(init?.searchParams))
      }

      throw new Error(`Unexpected payload path ${String(path)}`)
    })
  })

  it('returns null without refreshing when the watchlist is missing', async () => {
    watchlist = null

    await expect(getWatchlistWatchProviders('user_1', 'weekend')).resolves.toBeNull()
    expect(refreshFlatrateProviderKeys).not.toHaveBeenCalled()
    expect(payloadFetch).not.toHaveBeenCalledWith(
      '/api/watchlist-memberships',
      expect.anything(),
    )
  })

  it('returns keys read after ensure, not the stale keys on the membership', async () => {
    memberships = [
      membership({
        flatrateProviderKeys: ['STALE:1'],
        id: 1,
        media: mediaRow({ flatrateProviderKeys: ['STALE:1'], id: 11 }),
      }),
    ]

    await expect(getWatchlistWatchProviders('user_1', 'weekend')).resolves.toEqual({
      keysByMediaId: { '11': ['GB:9', 'US:8'] },
    })
    expect(refreshFlatrateProviderKeys).toHaveBeenCalledWith('user_1', [
      {
        id: 11,
        mediaType: 'movie',
        tmdbId: 550,
        watchProvidersSyncedAt: null,
      },
    ])
    expect(ensureCallOrder()).toBeLessThan(payloadCallOrder(requireCall(keysFetch())))
  })

  it('loads an id-only media relation before ensure and refreshes that row once', async () => {
    memberships = [
      membership({ id: 1, media: 12 }),
      membership({ id: 2, media: 12 }),
    ]

    await expect(getWatchlistWatchProviders('user_1', 'weekend')).resolves.toEqual({
      keysByMediaId: { '12': ['US:8'] },
    })
    expect(refreshFlatrateProviderKeys).toHaveBeenCalledWith('user_1', [
      {
        id: 12,
        mediaType: 'tv',
        tmdbId: 1396,
        watchProvidersSyncedAt: '2020-01-01T00:00:00.000Z',
      },
    ])
    expect(payloadCallOrder(requireCall(snapshotFetch()))).toBeLessThan(ensureCallOrder())
    expect(ensureCallOrder()).toBeLessThan(payloadCallOrder(requireCall(keysFetch())))
  })

  it('rejects when the refresh cannot run and does not read keys back', async () => {
    memberships = [membership({ id: 1, media: mediaRow({ id: 11 }) })]
    vi.mocked(refreshFlatrateProviderKeys).mockRejectedValue(new Error('TMDB down'))

    await expect(getWatchlistWatchProviders('user_1', 'weekend')).rejects.toThrow('TMDB down')
    expect(keysFetch()).toBeUndefined()
  })

  it('logs a title that failed to refresh and still returns the keys', async () => {
    const titleError = new Error('TMDB 404')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    memberships = [membership({ id: 1, media: mediaRow({ id: 11 }) })]
    vi.mocked(refreshFlatrateProviderKeys).mockResolvedValue([titleError])

    try {
      await expect(getWatchlistWatchProviders('user_1', 'weekend')).resolves.toEqual({
        keysByMediaId: { '11': ['GB:9', 'US:8'] },
      })
      expect(errorSpy).toHaveBeenCalledWith(expect.any(String), titleError)
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('rejects when a catalog row is missing from the key read', async () => {
    memberships = [membership({ id: 1, media: mediaRow({ id: 11 }) })]
    missingKeys = true

    await expect(getWatchlistWatchProviders('user_1', 'weekend')).rejects.toThrow(
      'Media 11 was not found',
    )
  })

  it('rejects a membership with no media before refreshing', async () => {
    memberships = [{ addedAt: '2026-01-01T00:00:00.000Z', id: 4, libraryItem: 4, watchlist: 4 } as WatchlistMembership]

    await expect(getWatchlistWatchProviders('user_1', 'weekend')).rejects.toThrow(
      'Membership 4 is missing media',
    )
    expect(refreshFlatrateProviderKeys).not.toHaveBeenCalled()
  })

  it('rejects when an id-only media relation cannot be loaded', async () => {
    memberships = [membership({ id: 1, media: 12 })]
    missingSnapshot = true

    await expect(getWatchlistWatchProviders('user_1', 'weekend')).rejects.toThrow(
      'Media 12 was not found',
    )
    expect(refreshFlatrateProviderKeys).not.toHaveBeenCalled()
  })

  it('returns an empty map for a watchlist with no titles', async () => {
    await expect(getWatchlistWatchProviders('user_1', 'weekend')).resolves.toEqual({
      keysByMediaId: {},
    })
    expect(refreshFlatrateProviderKeys).toHaveBeenCalledWith('user_1', [])
  })
})

type MediaQueryDoc = {
  flatrateProviderKeys?: string[]
  id: number
  mediaType?: 'movie' | 'tv'
  tmdbId?: number
  watchProvidersSyncedAt?: null | string
}

function ensureCallOrder(): number {
  const order = vi.mocked(refreshFlatrateProviderKeys).mock.invocationCallOrder[0]

  if (order == null) {
    throw new Error('refreshFlatrateProviderKeys was not called')
  }

  return order
}

function isKeysQuery(searchParams: SearchParams | undefined): boolean {
  return searchParams?.['select[flatrateProviderKeys]'] === 'true'
}

function keysFetch() {
  return vi.mocked(payloadFetch).mock.calls.find((call) => isKeysQuery(call[1]?.searchParams))
}

function mediaDocs(searchParams: SearchParams | undefined): MediaQueryDoc[] {
  if (isKeysQuery(searchParams)) {
    if (missingKeys) {
      return []
    }

    return requestedIds(searchParams).map((id) => ({
      flatrateProviderKeys: id === 12 ? ['US:8'] : ['GB:9', 'US:8'],
      id,
    }))
  }

  if (missingSnapshot) {
    return []
  }

  return requestedIds(searchParams).map((id) =>
    id === 12
      ? {
          id: 12,
          mediaType: 'tv' as const,
          tmdbId: 1396,
          watchProvidersSyncedAt: '2020-01-01T00:00:00.000Z',
        }
      : {
          id,
          mediaType: 'movie' as const,
          tmdbId: 550,
          watchProvidersSyncedAt: null,
        },
  )
}

function mediaRow({
  flatrateProviderKeys = null,
  id,
}: {
  flatrateProviderKeys?: null | string[]
  id: number
}): Media {
  return {
    flatrateProviderKeys,
    id,
    mediaType: 'movie',
    title: `Title ${id}`,
    tmdbId: 550,
    watchProvidersSyncedAt: null,
  } as Media
}

function membership({
  flatrateProviderKeys,
  id,
  media,
}: {
  flatrateProviderKeys?: null | string[]
  id: number
  media: Media | number
}): WatchlistMembership {
  const populated = typeof media === 'number' ? media : { ...media, flatrateProviderKeys }

  return {
    addedAt: '2026-01-01T00:00:00.000Z',
    id,
    libraryItem: {
      id: id + 100,
      media: populated,
      status: 'planned',
    },
    watchlist: 4,
  } as WatchlistMembership
}

function page<T>(docs: T[]): PayloadPaginatedDocs<T> {
  return {
    docs,
    hasNextPage: false,
    hasPrevPage: false,
    limit: 100,
    nextPage: null,
    page: 1,
    pagingCounter: 1,
    prevPage: null,
    totalDocs: docs.length,
    totalPages: 1,
  }
}

function payloadCallOrder(call: ReturnType<typeof keysFetch>): number {
  const calls = vi.mocked(payloadFetch).mock.calls
  const index = calls.indexOf(call as (typeof calls)[number])
  const order = vi.mocked(payloadFetch).mock.invocationCallOrder[index]

  if (index < 0 || order == null) {
    throw new Error('payload call was not recorded')
  }

  return order
}

function requestedIds(searchParams: SearchParams | undefined): number[] {
  return Object.entries(searchParams ?? {})
    .filter(([key]) => key.startsWith('where[id][in]'))
    .map(([, value]) => Number(value))
}

function requireCall<T>(call: T | undefined): T {
  if (call == null) {
    throw new Error('expected call was not made')
  }

  return call
}

function snapshotFetch() {
  return vi
    .mocked(payloadFetch)
    .mock.calls.find(
      (call) => call[0] === '/api/media' && !isKeysQuery(call[1]?.searchParams),
    )
}

function watchlistRow(): Watchlist {
  return { id: 4, slug: 'weekend', statsCache: null } as Watchlist
}
