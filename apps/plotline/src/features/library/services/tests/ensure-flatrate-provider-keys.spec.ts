import type { Media } from '@plotline/payload-types'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import {
  ensureFlatrateProviderKeys,
  ensureFlatrateProviderKeysForMedia,
  ensureFlatrateProviderKeysForMediaIds,
  type FlatrateProviderMediaRow,
  isWatchProvidersSnapshotFresh,
  refreshFlatrateProviderKeys,
  WATCH_PROVIDERS_TTL_MS,
} from '../ensure-flatrate-provider-keys'

const { getMovieTitleWatchProviders, getTvTitleWatchProviders } = vi.hoisted(() => ({
  getMovieTitleWatchProviders: vi.fn(),
  getTvTitleWatchProviders: vi.fn(),
}))

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

vi.mock('@plotline/shared/tmdb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@plotline/shared/tmdb')>()

  return {
    ...actual,
    createTmdbClient: () => ({
      getMovieTitleWatchProviders,
      getTvTitleWatchProviders,
    }),
  }
})

const netflix = { provider_id: 8, provider_name: 'Netflix' }
const prime = { provider_id: 9, provider_name: 'Prime Video' }

describe('isWatchProvidersSnapshotFresh', () => {
  const now = Date.parse('2026-06-01T00:00:00.000Z')

  it('treats a timestamp younger than 24 hours as fresh', () => {
    expect(
      isWatchProvidersSnapshotFresh(new Date(now - WATCH_PROVIDERS_TTL_MS + 1).toISOString(), now),
    ).toBe(true)
  })

  it('treats a timestamp that is 24 hours old, missing, or unparseable as stale', () => {
    expect(
      isWatchProvidersSnapshotFresh(new Date(now - WATCH_PROVIDERS_TTL_MS).toISOString(), now),
    ).toBe(false)
    expect(isWatchProvidersSnapshotFresh(null, now)).toBe(false)
    expect(isWatchProvidersSnapshotFresh(undefined, now)).toBe(false)
    expect(isWatchProvidersSnapshotFresh('not-a-date', now)).toBe(false)
  })

  it('treats a future timestamp as stale', () => {
    expect(isWatchProvidersSnapshotFresh(new Date(now + 60_000).toISOString(), now)).toBe(false)
  })
})

describe('ensureFlatrateProviderKeysForMediaIds', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
  })

  it('works through every id with at most four in flight', async () => {
    let inFlight = 0
    let peak = 0
    vi.mocked(payloadFetch).mockImplementation(async () => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 0))
      inFlight -= 1

      // A fresh snapshot, so the refresh stops after loading the row.
      return {
        id: 1,
        mediaType: 'movie',
        tmdbId: 1,
        watchProvidersSyncedAt: new Date().toISOString(),
      }
    })

    await ensureFlatrateProviderKeysForMediaIds(
      'user_1',
      Array.from({ length: 12 }, (_, index) => index + 1),
    )

    expect(payloadFetch).toHaveBeenCalledTimes(12)
    expect(peak).toBe(4)
  })
})

describe('ensureFlatrateProviderKeys', () => {
  const originalToken = process.env.TMDB_READ_ACCESS_TOKEN

  beforeEach(() => {
    process.env.TMDB_READ_ACCESS_TOKEN = 'test-token'
    getMovieTitleWatchProviders.mockReset()
    getTvTitleWatchProviders.mockReset()
    vi.mocked(payloadFetch).mockReset()
    vi.mocked(payloadFetch).mockResolvedValue(undefined)
  })

  afterEach(() => {
    if (originalToken === undefined) {
      delete process.env.TMDB_READ_ACCESS_TOKEN
    } else {
      process.env.TMDB_READ_ACCESS_TOKEN = originalToken
    }
  })

  it('fetches and patches one title when the same media id is listed twice', async () => {
    getMovieTitleWatchProviders.mockResolvedValue({
      id: 550,
      results: { US: { flatrate: [netflix] } },
    })

    await ensureFlatrateProviderKeys('user_1', [movieRow(), movieRow()])

    expect(getMovieTitleWatchProviders).toHaveBeenCalledTimes(1)
    expect(payloadFetch).toHaveBeenCalledTimes(1)
    expect(patchedBody('/api/media/7').flatrateProviderKeys).toEqual(['US:8'])
  })

  it('skips a title when any duplicate has a snapshot younger than 24 hours', async () => {
    const fresh = movieRow({
      watchProvidersSyncedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    })
    const stale = movieRow()
    const future = movieRow({
      watchProvidersSyncedAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    })

    await ensureFlatrateProviderKeys('user_1', [fresh, stale])
    await ensureFlatrateProviderKeys('user_1', [stale, fresh])
    await ensureFlatrateProviderKeys('user_1', [future, fresh])
    await ensureFlatrateProviderKeys('user_1', [fresh, future])

    expect(getMovieTitleWatchProviders).not.toHaveBeenCalled()
    expect(payloadFetch).not.toHaveBeenCalled()
  })

  it('does not fetch a snapshot younger than 24 hours', async () => {
    await ensureFlatrateProviderKeys('user_1', [
      movieRow({ watchProvidersSyncedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString() }),
    ])

    expect(getMovieTitleWatchProviders).not.toHaveBeenCalled()
    expect(getTvTitleWatchProviders).not.toHaveBeenCalled()
    expect(payloadFetch).not.toHaveBeenCalled()
  })

  it('stores flatrate keys from every country and a timestamp', async () => {
    getMovieTitleWatchProviders.mockResolvedValue({
      id: 550,
      results: {
        de: { rent: [{ provider_id: 2, provider_name: 'Apple TV' }] },
        gb: { flatrate: [prime, netflix] },
        US: { flatrate: [netflix] },
      },
    })

    await ensureFlatrateProviderKeys('user_1', [movieRow()])

    expect(getMovieTitleWatchProviders).toHaveBeenCalledWith(550)
    expect(getTvTitleWatchProviders).not.toHaveBeenCalled()
    expect(payloadFetch).toHaveBeenCalledWith('/api/media/7', {
      body: {
        flatrateProviderKeys: ['GB:8', 'GB:9', 'US:8'],
        watchProvidersSyncedAt: expect.any(String),
      },
      clerkUserId: 'user_1',
      method: 'PATCH',
    })

    const body = patchedBody('/api/media/7')

    expect(Date.parse(body.watchProvidersSyncedAt)).not.toBeNaN()
  })

  it('stamps a title that was checked and has no flatrate offers', async () => {
    getMovieTitleWatchProviders.mockResolvedValue({
      id: 550,
      results: { US: { rent: [netflix] } },
    })

    await ensureFlatrateProviderKeys('user_1', [movieRow()])

    expect(patchedBody('/api/media/7').flatrateProviderKeys).toEqual([])
    expect(Date.parse(patchedBody('/api/media/7').watchProvidersSyncedAt)).not.toBeNaN()
  })

  it('fetches TV providers on the TV route', async () => {
    getTvTitleWatchProviders.mockResolvedValue({
      id: 1396,
      results: { US: { flatrate: [netflix] } },
    })

    await ensureFlatrateProviderKeys('user_1', [movieRow({ mediaType: 'tv', tmdbId: 1396 })])

    expect(getTvTitleWatchProviders).toHaveBeenCalledWith(1396)
    expect(getMovieTitleWatchProviders).not.toHaveBeenCalled()
    expect(patchedBody('/api/media/7').flatrateProviderKeys).toEqual(['US:8'])
  })

  it('fetches four titles at a time', async () => {
    const pending: Array<() => void> = []

    getMovieTitleWatchProviders.mockImplementation(
      () =>
        new Promise((resolve) => {
          pending.push(() => resolve({ id: 1, results: {} }))
        }),
    )

    const done = ensureFlatrateProviderKeys(
      'user_1',
      [1, 2, 3, 4, 5].map((id) => movieRow({ id, tmdbId: id })),
    )

    await vi.waitFor(() => {
      expect(getMovieTitleWatchProviders).toHaveBeenCalledTimes(4)
    })
    expect(pending).toHaveLength(4)

    const releaseFirst = pending[0]

    if (releaseFirst == null) {
      throw new Error('Expected the first provider fetch to be in flight')
    }

    releaseFirst()

    await vi.waitFor(() => {
      expect(getMovieTitleWatchProviders).toHaveBeenCalledTimes(5)
    })

    for (const release of pending.slice(1)) {
      release()
    }

    await done
    expect(payloadFetch).toHaveBeenCalledTimes(5)
  })

  it('does not stamp a title whose provider fetch failed', async () => {
    getMovieTitleWatchProviders.mockImplementation((tmdbId: number) => {
      if (tmdbId === 2) {
        return Promise.reject(new Error('TMDB down'))
      }

      return Promise.resolve({
        id: tmdbId,
        results: { US: { flatrate: [netflix] } },
      })
    })

    await expect(
      ensureFlatrateProviderKeys('user_1', [
        movieRow({ id: 1, tmdbId: 1 }),
        movieRow({ id: 2, tmdbId: 2 }),
      ]),
    ).rejects.toThrow('TMDB down')

    expect(payloadFetch).toHaveBeenCalledTimes(1)
    expect(patchedBody('/api/media/1').flatrateProviderKeys).toEqual(['US:8'])
    expect(payloadFetch).not.toHaveBeenCalledWith('/api/media/2', expect.anything())
  })

  it('reports a failed title without rejecting and still saves the others', async () => {
    const refreshError = new Error('TMDB 404')

    getMovieTitleWatchProviders.mockImplementation((tmdbId: number) => {
      if (tmdbId === 2) {
        return Promise.reject(refreshError)
      }

      return Promise.resolve({
        id: tmdbId,
        results: { US: { flatrate: [netflix] } },
      })
    })

    await expect(
      refreshFlatrateProviderKeys('user_1', [
        movieRow({ id: 1, tmdbId: 1 }),
        movieRow({ id: 2, tmdbId: 2 }),
        movieRow({ id: 3, tmdbId: 3 }),
      ]),
    ).resolves.toEqual([refreshError])

    expect(patchedBody('/api/media/1').flatrateProviderKeys).toEqual(['US:8'])
    expect(patchedBody('/api/media/3').flatrateProviderKeys).toEqual(['US:8'])
    expect(payloadFetch).not.toHaveBeenCalledWith('/api/media/2', expect.anything())
  })

  it('still rejects from the refresh when TMDB is not configured', async () => {
    delete process.env.TMDB_READ_ACCESS_TOKEN

    await expect(refreshFlatrateProviderKeys('user_1', [movieRow()])).rejects.toThrow(
      'TMDB is not configured',
    )
  })

  it('fails before writing when TMDB is not configured', async () => {
    delete process.env.TMDB_READ_ACCESS_TOKEN

    await expect(ensureFlatrateProviderKeys('user_1', [movieRow()])).rejects.toThrow(
      'TMDB is not configured',
    )
    expect(getMovieTitleWatchProviders).not.toHaveBeenCalled()
    expect(payloadFetch).not.toHaveBeenCalled()
  })

  it('skips a fresh row without a TMDB token', async () => {
    delete process.env.TMDB_READ_ACCESS_TOKEN

    await ensureFlatrateProviderKeys('user_1', [
      movieRow({ watchProvidersSyncedAt: new Date().toISOString() }),
    ])

    expect(getMovieTitleWatchProviders).not.toHaveBeenCalled()
    expect(payloadFetch).not.toHaveBeenCalled()
  })
})

describe('ensureFlatrateProviderKeysForMedia', () => {
  const originalToken = process.env.TMDB_READ_ACCESS_TOKEN
  let errorSpy!: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    process.env.TMDB_READ_ACCESS_TOKEN = 'test-token'
    getMovieTitleWatchProviders.mockReset()
    getTvTitleWatchProviders.mockReset()
    vi.mocked(payloadFetch).mockReset()
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    errorSpy.mockRestore()

    if (originalToken === undefined) {
      delete process.env.TMDB_READ_ACCESS_TOKEN
    } else {
      process.env.TMDB_READ_ACCESS_TOKEN = originalToken
    }
  })

  it("loads an id, then stores that title's flatrate keys", async () => {
    vi.mocked(payloadFetch).mockImplementation(async (path, init) => {
      if (init?.method === 'GET') {
        return mediaDocument()
      }

      return undefined
    })
    getMovieTitleWatchProviders.mockResolvedValue({
      id: 550,
      results: { US: { flatrate: [netflix] } },
    })

    await ensureFlatrateProviderKeysForMedia('user_1', 7)

    expect(payloadFetch).toHaveBeenCalledWith('/api/media/7', {
      clerkUserId: 'user_1',
      method: 'GET',
      searchParams: { depth: 0 },
    })
    expect(patchedBody('/api/media/7').flatrateProviderKeys).toEqual(['US:8'])
  })

  it('does not fetch providers when the loaded snapshot is fresh', async () => {
    vi.mocked(payloadFetch).mockResolvedValue(
      mediaDocument({ watchProvidersSyncedAt: new Date().toISOString() }),
    )

    await ensureFlatrateProviderKeysForMedia('user_1', 7)

    expect(getMovieTitleWatchProviders).not.toHaveBeenCalled()
    expect(payloadFetch).toHaveBeenCalledTimes(1)
  })

  it('reloads a populated media relation instead of using the embedded row', async () => {
    vi.mocked(payloadFetch).mockImplementation(async (_path, init) => {
      if (init?.method === 'GET') {
        return mediaDocument()
      }

      return undefined
    })
    getMovieTitleWatchProviders.mockResolvedValue({
      id: 550,
      results: { US: { flatrate: [netflix] } },
    })

    await ensureFlatrateProviderKeysForMedia(
      'user_1',
      mediaDocument({ tmdbId: 999, watchProvidersSyncedAt: new Date().toISOString() }),
    )

    expect(payloadFetch).toHaveBeenCalledWith('/api/media/7', {
      clerkUserId: 'user_1',
      method: 'GET',
      searchParams: { depth: 0 },
    })
    expect(getMovieTitleWatchProviders).toHaveBeenCalledWith(550)
    expect(getMovieTitleWatchProviders).not.toHaveBeenCalledWith(999)
  })

  it('leaves the library write in place when the provider fetch fails', async () => {
    vi.mocked(payloadFetch).mockResolvedValue(mediaDocument())
    getMovieTitleWatchProviders.mockRejectedValue(new Error('TMDB down'))

    await expect(ensureFlatrateProviderKeysForMedia('user_1', 7)).resolves.toBeUndefined()
    expect(payloadFetch).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalled()
  })
})

function mediaDocument(overrides: Partial<Media> = {}): Media {
  return {
    createdAt: '2026-01-01T00:00:00.000Z',
    id: 7,
    mediaType: 'movie',
    title: 'Fight Club',
    tmdbId: 550,
    updatedAt: '2026-01-01T00:00:00.000Z',
    watchProvidersSyncedAt: null,
    ...overrides,
  }
}

function movieRow(overrides: Partial<FlatrateProviderMediaRow> = {}): FlatrateProviderMediaRow {
  return {
    id: 7,
    mediaType: 'movie',
    tmdbId: 550,
    watchProvidersSyncedAt: null,
    ...overrides,
  }
}

function patchedBody(path: string): {
  flatrateProviderKeys: string[]
  watchProvidersSyncedAt: string
} {
  const call = vi
    .mocked(payloadFetch)
    .mock.calls.find((entry) => entry[0] === path && entry[1]?.method === 'PATCH')
  const body = call?.[1]?.body

  if (body == null || typeof body !== 'object') {
    throw new Error(`Expected a PATCH body for ${path}`)
  }

  return body as { flatrateProviderKeys: string[]; watchProvidersSyncedAt: string }
}
