import type { Media } from '@plotline/payload-types'
import type { PayloadRequest } from 'payload'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { withLibraryItemCreateLock } from '../../collections/watch-events/utils/withLibraryItemRowLock'
import { SKIP_WATCHLIST_STATS_RECALC } from '../../collections/watchlists/context'
import { lockWatchlistMemberships } from '../../utilities/lockWatchlistMemberships'
import { recalculateWatchlistStatsById } from '../../utilities/recalculateWatchlistStatsById'
import { runInPayloadTransaction } from '../../utilities/runInPayloadTransaction'
import { addToListsEndpoint } from '../add-to-lists'
import { requireProfileContext, requireServiceAuth } from '../helpers'
import { resolveMedia } from '../resolve-media'

vi.mock('../helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../helpers')>()

  return {
    ...actual,
    requireProfileContext: vi.fn(async () => ({ profileId: 22 })),
    requireServiceAuth: vi.fn(async () => null),
  }
})

vi.mock('../resolve-media', () => ({
  resolveMedia: vi.fn(),
}))

vi.mock('../../collections/watch-events/utils/withLibraryItemRowLock', () => ({
  withLibraryItemCreateLock: vi.fn(
    async (
      _req: PayloadRequest,
      _profileId: number,
      _mediaId: number,
      fn: () => Promise<unknown>,
    ) => fn(),
  ),
}))

vi.mock('../../utilities/runInPayloadTransaction', () => ({
  runInPayloadTransaction: vi.fn(async (_req: unknown, fn: () => Promise<unknown>) => fn()),
}))

vi.mock('../../utilities/lockWatchlistMemberships', () => ({
  lockWatchlistMemberships: vi.fn(async () => undefined),
}))

vi.mock('../../utilities/recalculateWatchlistStatsById', () => ({
  recalculateWatchlistStatsById: vi.fn(async () => undefined),
}))

const arrival = {
  id: 9,
  mediaType: 'movie',
  title: 'Arrival',
} as Media

const theWire = {
  id: 4,
  mediaType: 'tv',
  title: 'The Wire',
} as Media

let insideCreateLock = false
let insideTransaction = false

type FindArgs = {
  collection: string
  where?: {
    and?: Array<Record<string, WhereClause>>
  }
}

type WatchlistDoc = {
  id: number
  owner: number
  slug: string
}

type WhereClause = {
  equals?: number
  in?: number[]
}

function createReq(
  body: unknown,
  options?: {
    existingLibraryByMediaId?: Record<number, number>
    existingMemberships?: ReadonlySet<string>
    watchlists?: WatchlistDoc[]
  },
) {
  const events: string[] = []
  const existingLibraryByMediaId = options?.existingLibraryByMediaId ?? {}
  const existingMemberships = options?.existingMemberships ?? new Set<string>()
  let nextLibraryItemId = 30
  let nextMembershipId = 70

  const find = vi.fn(async ({ collection, where }: FindArgs) => {
    events.push(`find:${collection}`)

    if (collection === 'watchlists') {
      expect(insideTransaction).toBe(false)

      return { docs: options?.watchlists ?? [queue, challenge] }
    }

    expect(insideTransaction).toBe(true)

    if (collection === 'library-items') {
      expect(insideCreateLock).toBe(true)
      const mediaId = readEquals(where, 'media')
      const libraryItemId = mediaId == null ? undefined : existingLibraryByMediaId[mediaId]

      return {
        docs: libraryItemId == null ? [] : [{ id: libraryItemId, media: mediaId, profile: 22 }],
      }
    }

    expect(insideCreateLock).toBe(false)
    const libraryItemId = readEquals(where, 'libraryItem')
    const watchlistId = readEquals(where, 'watchlist')
    const key = `${watchlistId}:${libraryItemId}`

    return {
      docs: existingMemberships.has(key)
        ? [{ id: 9, libraryItem: libraryItemId, watchlist: watchlistId }]
        : [],
    }
  })
  const create = vi.fn(
    async ({
      collection,
      context,
      data,
    }: {
      collection: string
      context?: Record<string, unknown>
      data: Record<string, unknown>
    }) => {
      events.push(`create:${collection}`)
      expect(insideTransaction).toBe(true)

      if (context) {
        req.context = { ...req.context, ...context }
      }

      if (collection === 'library-items') {
        expect(insideCreateLock).toBe(true)
        const id = nextLibraryItemId
        nextLibraryItemId += 1

        return { id, ...data }
      }

      expect(insideCreateLock).toBe(false)
      const id = nextMembershipId
      nextMembershipId += 1

      return { id, ...data }
    },
  )

  const req = {
    context: {} as Record<string, unknown>,
    json: async () => body,
    payload: {
      create,
      find,
    },
  } as unknown as PayloadRequest

  return { create, events, find, req }
}

const queue: WatchlistDoc = { id: 3, owner: 22, slug: 'queue' }
const challenge: WatchlistDoc = { id: 8, owner: 22, slug: 'challenge' }

function readEquals(where: FindArgs['where'], field: string): number | undefined {
  const clause = where?.and?.find((entry) => entry[field]?.equals != null)

  return clause?.[field]?.equals
}

async function readResponse(req: PayloadRequest): Promise<Response> {
  const response = await addToListsEndpoint.handler(req)

  if (!(response instanceof Response)) {
    throw new Error('Expected add-to-lists handler to return a Response')
  }

  return response
}

describe('addToListsEndpoint', () => {
  beforeEach(() => {
    insideCreateLock = false
    insideTransaction = false
    vi.mocked(requireServiceAuth).mockReset()
    vi.mocked(requireServiceAuth).mockResolvedValue(null)
    vi.mocked(requireProfileContext).mockReset()
    vi.mocked(requireProfileContext).mockResolvedValue({ profileId: 22 })
    vi.mocked(resolveMedia).mockReset()
    vi.mocked(runInPayloadTransaction).mockClear()
    vi.mocked(withLibraryItemCreateLock).mockClear()
    vi.mocked(lockWatchlistMemberships).mockClear()
    vi.mocked(recalculateWatchlistStatsById).mockReset()
    vi.mocked(recalculateWatchlistStatsById).mockResolvedValue(undefined)
    vi.mocked(runInPayloadTransaction).mockImplementation(async (_req, fn) => {
      insideTransaction = true

      try {
        return await fn()
      } finally {
        insideTransaction = false
      }
    })
    vi.mocked(withLibraryItemCreateLock).mockImplementation(
      async (_req, _profileId, _mediaId, fn) => {
        expect(insideTransaction).toBe(true)
        insideCreateLock = true

        try {
          return await fn()
        } finally {
          insideCreateLock = false
        }
      },
    )
  })

  it('creates a missing library item as planned and recalculates each list once', async () => {
    vi.mocked(resolveMedia).mockResolvedValue(arrival)
    const { create, events, find, req } = createReq({
      titles: [{ mediaId: 9 }],
      watchlistIds: [8, 3],
    })
    vi.mocked(recalculateWatchlistStatsById).mockImplementation(async (_payload, watchlistId) => {
      expect(req.context[SKIP_WATCHLIST_STATS_RECALC]).toBeUndefined()
      req.context[SKIP_WATCHLIST_STATS_RECALC] = true

      return { id: watchlistId } as never
    })

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      alreadyPresent: 0,
      created: 2,
      mediaIds: [9],
      watchlistSlugs: ['queue', 'challenge'],
    })
    expect(events).toEqual([
      'find:watchlists',
      'find:library-items',
      'create:library-items',
      'find:watchlist-memberships',
      'create:watchlist-memberships',
      'find:watchlist-memberships',
      'create:watchlist-memberships',
    ])
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'watchlists',
        where: {
          and: [{ id: { in: [3, 8] } }, { owner: { equals: 22 } }],
        },
      }),
    )
    expect(create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        collection: 'library-items',
        data: {
          media: 9,
          profile: 22,
          progress: {
            type: 'movie',
            watched: false,
          },
          source: 'manual',
          status: 'planned',
        },
        overrideAccess: true,
        req,
      }),
    )
    expect(create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        collection: 'watchlist-memberships',
        context: { [SKIP_WATCHLIST_STATS_RECALC]: true },
        data: {
          addedAt: expect.any(String),
          libraryItem: 30,
          watchlist: 3,
        },
        overrideAccess: true,
        req,
      }),
    )
    expect(create).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        data: expect.objectContaining({
          libraryItem: 30,
          watchlist: 8,
        }),
      }),
    )
    expect(create.mock.calls[1]?.[0].data).not.toHaveProperty('note')
    expect(recalculateWatchlistStatsById).toHaveBeenNthCalledWith(1, req.payload, 3, req)
    expect(recalculateWatchlistStatsById).toHaveBeenNthCalledWith(2, req.payload, 8, req)
    expect(recalculateWatchlistStatsById).toHaveBeenCalledTimes(2)
    expect(withLibraryItemCreateLock).toHaveBeenCalledWith(req, 22, 9, expect.any(Function))
    expect(runInPayloadTransaction).toHaveBeenCalledOnce()
  })

  it('reuses an existing library item and membership without inserting or recalculating', async () => {
    vi.mocked(resolveMedia).mockResolvedValue(arrival)
    const { create, req } = createReq(
      { titles: [{ mediaId: 9 }, { mediaId: 9 }], watchlistIds: [3, 3] },
      {
        existingLibraryByMediaId: { 9: 11 },
        existingMemberships: new Set(['3:11']),
        watchlists: [queue],
      },
    )

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      alreadyPresent: 1,
      created: 0,
      mediaIds: [9],
      watchlistSlugs: ['queue'],
    })
    expect(create).not.toHaveBeenCalled()
    expect(resolveMedia).toHaveBeenCalledOnce()
    expect(lockWatchlistMemberships).toHaveBeenCalledWith(req, 3)
    expect(recalculateWatchlistStatsById).not.toHaveBeenCalled()
    expect(withLibraryItemCreateLock).toHaveBeenCalledOnce()
  })

  it('rejects a watchlist the profile does not own before taking a lock', async () => {
    const { create, req } = createReq(
      { titles: [{ mediaId: 9 }], watchlistIds: [3] },
      { watchlists: [{ id: 3, owner: 99, slug: 'theirs' }] },
    )

    const response = await readResponse(req)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Watchlist not found' })
    expect(create).not.toHaveBeenCalled()
    expect(resolveMedia).not.toHaveBeenCalled()
    expect(runInPayloadTransaction).not.toHaveBeenCalled()
    expect(withLibraryItemCreateLock).not.toHaveBeenCalled()
    expect(lockWatchlistMemberships).not.toHaveBeenCalled()
  })

  it('locks titles in media-id order and recalculates each list once for many titles', async () => {
    vi.mocked(resolveMedia).mockImplementation(async (_req, title) => {
      expect(insideTransaction).toBe(true)
      expect(insideCreateLock).toBe(false)

      return title.tmdbId === 1398 ? theWire : arrival
    })
    const { create, events, req } = createReq({
      titles: [
        { mediaType: 'tv', title: 'The Wire', tmdbId: 1398 },
        { mediaType: 'movie', title: 'Arrival', tmdbId: 329865 },
      ],
      watchlistIds: [8, 3],
    })
    const recalcIds: Array<number | string> = []
    vi.mocked(recalculateWatchlistStatsById).mockImplementation(async (_payload, watchlistId) => {
      expect(req.context[SKIP_WATCHLIST_STATS_RECALC]).toBeUndefined()
      req.context[SKIP_WATCHLIST_STATS_RECALC] = true
      recalcIds.push(watchlistId)

      return undefined
    })

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      alreadyPresent: 0,
      created: 4,
      mediaIds: [4, 9],
      watchlistSlugs: ['queue', 'challenge'],
    })
    expect(vi.mocked(resolveMedia).mock.calls.map((call) => call[1]?.tmdbId)).toEqual([
      329865, 1398,
    ])
    expect(withLibraryItemCreateLock).toHaveBeenNthCalledWith(1, req, 22, 4, expect.any(Function))
    expect(withLibraryItemCreateLock).toHaveBeenNthCalledWith(2, req, 22, 9, expect.any(Function))
    expect(lockWatchlistMemberships).toHaveBeenNthCalledWith(1, req, 3)
    expect(lockWatchlistMemberships).toHaveBeenNthCalledWith(2, req, 8)
    expect(events.indexOf('create:watchlist-memberships')).toBeGreaterThan(
      events.lastIndexOf('create:library-items'),
    )
    expect(create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          media: 4,
          progress: {
            type: 'tv',
            watched: undefined,
          },
          status: 'planned',
        }),
      }),
    )
    expect(recalcIds).toEqual([3, 8])
    expect(recalculateWatchlistStatsById).toHaveBeenCalledTimes(2)
  })

  it('resolves catalog rows in tmdb id order instead of request order', async () => {
    const resolvedIds: number[] = []
    vi.mocked(resolveMedia).mockImplementation(async (_req, title) => {
      const tmdbId = Number(title.tmdbId)
      resolvedIds.push(tmdbId)

      return { id: tmdbId, mediaType: 'movie', title: title.title } as Media
    })
    const { req } = createReq(
      {
        titles: [
          { mediaType: 'movie', title: 'Later', tmdbId: 50 },
          { mediaType: 'movie', title: 'Earlier', tmdbId: 10 },
        ],
        watchlistIds: [3],
      },
      { watchlists: [queue] },
    )

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(resolvedIds).toEqual([10, 50])
  })

  it('recalculates only the list that gained a membership', async () => {
    vi.mocked(resolveMedia).mockResolvedValue(arrival)
    const { req } = createReq(
      { titles: [{ mediaId: 9 }], watchlistIds: [3, 8] },
      {
        existingLibraryByMediaId: { 9: 11 },
        existingMemberships: new Set(['3:11']),
      },
    )

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      alreadyPresent: 1,
      created: 1,
    })
    expect(recalculateWatchlistStatsById).toHaveBeenCalledTimes(1)
    expect(recalculateWatchlistStatsById).toHaveBeenCalledWith(req.payload, 8, req)
    expect(lockWatchlistMemberships).toHaveBeenNthCalledWith(1, req, 3)
    expect(lockWatchlistMemberships).toHaveBeenNthCalledWith(2, req, 8)
  })

  it('returns the media error without writing when a title cannot be resolved', async () => {
    const missing = Response.json({ error: 'title is required when using tmdbId' }, { status: 400 })
    vi.mocked(resolveMedia).mockResolvedValue(missing)
    const { create, req } = createReq({
      titles: [{ mediaType: 'movie', tmdbId: 550 }],
      watchlistIds: [3],
    })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'title is required when using tmdbId' })
    expect(create).not.toHaveBeenCalled()
    expect(withLibraryItemCreateLock).not.toHaveBeenCalled()
  })

  it('rejects more than 100 titles before opening a transaction', async () => {
    const titles = Array.from({ length: 101 }, (_value, index) => ({ mediaId: index + 1 }))
    const { req } = createReq({ titles, watchlistIds: [3] })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'At most 100 titles can be added at once',
    })
    expect(runInPayloadTransaction).not.toHaveBeenCalled()
    expect(resolveMedia).not.toHaveBeenCalled()
  })

  it('rejects more than 500 title and watchlist pairs before reading watchlists', async () => {
    const titles = Array.from({ length: 100 }, (_value, index) => ({ mediaId: index + 1 }))
    const { find, req } = createReq({ titles, watchlistIds: [1, 2, 3, 4, 5, 6] })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'At most 500 title and watchlist pairs can be added at once',
    })
    expect(find).not.toHaveBeenCalled()
    expect(runInPayloadTransaction).not.toHaveBeenCalled()
  })

  it('rejects a watchlist id that is not a positive integer', async () => {
    const { req } = createReq({ titles: [{ mediaId: 9 }], watchlistIds: [0] })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'watchlistIds must be valid numbers' })
    expect(runInPayloadTransaction).not.toHaveBeenCalled()
  })
})
