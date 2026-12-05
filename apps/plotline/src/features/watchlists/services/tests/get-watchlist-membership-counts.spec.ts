import { beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

import {
  getWatchlistMembershipCounts,
  parseWatchlistMembershipCountIds,
} from '../get-watchlist-membership-counts'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

type MembershipRef = {
  libraryItem: { id: number } | number
  watchlist: { id: number } | number
}

let libraryItemPages: number[][] = [[4, 9]]
let membershipPages: MembershipRef[][] = [[]]
let profileId: null | number = 7

describe('getWatchlistMembershipCounts', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
    libraryItemPages = [[4, 9]]
    membershipPages = [[]]
    profileId = 7
    installFetch()
  })

  it('counts owned library items per watchlist and omits lists with no overlap', async () => {
    membershipPages = [
      [
        { libraryItem: 9, watchlist: 11 },
        { libraryItem: 4, watchlist: 10 },
        { libraryItem: 9, watchlist: 10 },
      ],
    ]

    await expect(getWatchlistMembershipCounts('user_1', [15, 4, 9])).resolves.toEqual([
      { count: 2, watchlistId: 10 },
      { count: 1, watchlistId: 11 },
    ])
    expect(payloadPaths()).toEqual([
      '/api/profiles',
      '/api/library-items',
      '/api/watchlist-memberships',
    ])
    expect(callsTo('/api/profiles')[0]?.[1]).toMatchObject({
      clerkUserId: 'user_1',
      method: 'GET',
      searchParams: {
        depth: 0,
        limit: 1,
        'select[id]': 'true',
        'where[clerkUserId][equals]': 'user_1',
      },
    })
    expect(callsTo('/api/library-items')[0]?.[1]?.searchParams).toMatchObject({
      depth: 0,
      page: 1,
      'select[id]': 'true',
      sort: 'id',
      'where[id][in][0]': 4,
      'where[id][in][1]': 9,
      'where[id][in][2]': 15,
      'where[profile][equals]': 7,
    })
    expect(callsTo('/api/watchlist-memberships')[0]?.[1]?.searchParams).toMatchObject({
      depth: 0,
      page: 1,
      'select[libraryItem]': 'true',
      'select[watchlist]': 'true',
      sort: 'id',
      'where[libraryItem][in][0]': 4,
      'where[libraryItem][in][1]': 9,
      'where[watchlist.owner][equals]': 7,
    })
    expect(callsTo('/api/watchlist-memberships')[0]?.[1]?.searchParams).not.toHaveProperty(
      'where[libraryItem][in][2]',
    )
  })

  it('uses the resolved profile id when confirming items and memberships', async () => {
    profileId = 42
    libraryItemPages = [[4]]
    membershipPages = [[{ libraryItem: 4, watchlist: 3 }]]

    await expect(getWatchlistMembershipCounts('user_1', [4])).resolves.toEqual([
      { count: 1, watchlistId: 3 },
    ])
    expect(callsTo('/api/library-items')[0]?.[1]?.searchParams).toMatchObject({
      'where[profile][equals]': 42,
    })
    expect(callsTo('/api/watchlist-memberships')[0]?.[1]?.searchParams).toMatchObject({
      'where[watchlist.owner][equals]': 42,
    })
  })

  it('returns no counts when the profile has none of the library items', async () => {
    libraryItemPages = [[]]

    await expect(getWatchlistMembershipCounts('user_1', [15])).resolves.toEqual([])
    expect(payloadPaths()).toEqual(['/api/profiles', '/api/library-items'])
  })

  it('returns no counts when the user has no profile', async () => {
    profileId = null

    await expect(getWatchlistMembershipCounts('user_1', [4])).resolves.toEqual([])
    expect(payloadPaths()).toEqual(['/api/profiles'])
  })

  it('returns no counts for an empty id list without querying Payload', async () => {
    await expect(getWatchlistMembershipCounts('user_1', [])).resolves.toEqual([])
    await expect(getWatchlistMembershipCounts('user_1', [0, -3])).resolves.toEqual([])
    expect(payloadFetch).not.toHaveBeenCalled()
  })

  it('counts each library item once when the same membership is repeated', async () => {
    membershipPages = [
      [
        { libraryItem: 4, watchlist: 10 },
        { libraryItem: 4, watchlist: 10 },
      ],
    ]

    await expect(getWatchlistMembershipCounts('user_1', [4])).resolves.toEqual([
      { count: 1, watchlistId: 10 },
    ])
  })

  it('ignores a membership whose library item is outside the owned set', async () => {
    libraryItemPages = [[4]]
    membershipPages = [
      [
        { libraryItem: 4, watchlist: 10 },
        { libraryItem: 15, watchlist: 10 },
        { libraryItem: 15, watchlist: 12 },
      ],
    ]

    await expect(getWatchlistMembershipCounts('user_1', [4, 15])).resolves.toEqual([
      { count: 1, watchlistId: 10 },
    ])
  })

  it('reads populated relationship ids', async () => {
    membershipPages = [[{ libraryItem: { id: 4 }, watchlist: { id: 8 } }]]

    await expect(getWatchlistMembershipCounts('user_1', [4])).resolves.toEqual([
      { count: 1, watchlistId: 8 },
    ])
  })

  it('follows library-item and membership pages and dedupes owned ids', async () => {
    libraryItemPages = [[9], [9, 4]]
    membershipPages = [[{ libraryItem: 4, watchlist: 3 }], [{ libraryItem: 9, watchlist: 3 }]]

    await expect(getWatchlistMembershipCounts('user_1', [9, 4])).resolves.toEqual([
      { count: 2, watchlistId: 3 },
    ])
    expect(callsTo('/api/library-items').map((call) => call[1]?.searchParams?.page)).toEqual([1, 2])
    expect(
      callsTo('/api/watchlist-memberships').map((call) => call[1]?.searchParams?.page),
    ).toEqual([1, 2])
    expect(callsTo('/api/library-items')[1]?.[1]?.searchParams).toMatchObject({
      sort: 'id',
      'where[id][in][0]': 4,
      'where[id][in][1]': 9,
      'where[profile][equals]': 7,
    })
    expect(callsTo('/api/watchlist-memberships')[1]?.[1]?.searchParams).toMatchObject({
      sort: 'id',
      'where[libraryItem][in][0]': 4,
      'where[libraryItem][in][1]': 9,
    })
    expect(callsTo('/api/watchlist-memberships')[0]?.[1]?.searchParams).not.toHaveProperty(
      'where[libraryItem][in][2]',
    )
  })

  it('accepts 100 ids and queries that full set', async () => {
    const ids = Array.from({ length: 100 }, (_, index) => index + 1)

    libraryItemPages = [ids]

    await expect(getWatchlistMembershipCounts('user_1', ids)).resolves.toEqual([])
    expect(callsTo('/api/library-items')[0]?.[1]?.searchParams).toMatchObject({
      'where[id][in][0]': 1,
      'where[id][in][99]': 100,
    })
    expect(payloadPaths()).toEqual([
      '/api/profiles',
      '/api/library-items',
      '/api/watchlist-memberships',
    ])
  })

  it('rejects more than 100 ids before querying Payload', async () => {
    const ids = Array.from({ length: 101 }, (_, index) => index + 1)

    await expect(getWatchlistMembershipCounts('user_1', ids)).rejects.toThrow(
      'libraryItemIds accepts at most 100 ids',
    )
    expect(payloadFetch).not.toHaveBeenCalled()
  })

  it('rejects when the profile lookup fails', async () => {
    vi.mocked(payloadFetch).mockRejectedValue(new Error('profiles down'))

    await expect(getWatchlistMembershipCounts('user_1', [4])).rejects.toThrow('profiles down')
  })
})

describe('parseWatchlistMembershipCountIds', () => {
  it('requires libraryItemIds', () => {
    expect(parseWatchlistMembershipCountIds(null)).toEqual({
      error: 'libraryItemIds is required',
      ok: false,
    })
    expect(parseWatchlistMembershipCountIds('')).toEqual({
      error: 'libraryItemIds is required',
      ok: false,
    })
    expect(parseWatchlistMembershipCountIds('  ,  ')).toEqual({
      error: 'libraryItemIds is required',
      ok: false,
    })
  })

  it('rejects tokens that are not positive integers', () => {
    expect(parseWatchlistMembershipCountIds('0')).toEqual({
      error: 'libraryItemIds must be positive integers',
      ok: false,
    })
    expect(parseWatchlistMembershipCountIds('1,-2')).toEqual({
      error: 'libraryItemIds must be positive integers',
      ok: false,
    })
    expect(parseWatchlistMembershipCountIds('1.5')).toEqual({
      error: 'libraryItemIds must be positive integers',
      ok: false,
    })
    expect(parseWatchlistMembershipCountIds('01')).toEqual({
      error: 'libraryItemIds must be positive integers',
      ok: false,
    })
    expect(parseWatchlistMembershipCountIds('foo')).toEqual({
      error: 'libraryItemIds must be positive integers',
      ok: false,
    })
    expect(parseWatchlistMembershipCountIds('9007199254740993')).toEqual({
      error: 'libraryItemIds must be positive integers',
      ok: false,
    })
  })

  it('returns unique ids in ascending order', () => {
    expect(parseWatchlistMembershipCountIds(' 9, 4,9 ,')).toEqual({
      ids: [4, 9],
      ok: true,
    })
  })

  it('rejects more than 100 ids', () => {
    const raw = Array.from({ length: 101 }, (_, index) => index + 1).join(',')

    expect(parseWatchlistMembershipCountIds(raw)).toEqual({
      error: 'libraryItemIds accepts at most 100 ids',
      ok: false,
    })
  })
})

function callsTo(path: string) {
  return vi.mocked(payloadFetch).mock.calls.filter((call) => call[0] === path)
}

function installFetch() {
  vi.mocked(payloadFetch).mockImplementation(async (path, init) => {
    const pageNumber = Number(init?.searchParams?.page ?? 1)
    const index = pageNumber - 1

    if (path === '/api/profiles') {
      return paged(profileId == null ? [] : [[{ id: profileId }]], 0)
    }

    if (path === '/api/library-items') {
      return paged(
        libraryItemPages.map((ids) => ids.map((id) => ({ id }))),
        index,
      )
    }

    if (path === '/api/watchlist-memberships') {
      return paged(membershipPages, index)
    }

    throw new Error(`Unexpected payload path ${String(path)}`)
  })
}

function paged<T>(pages: readonly (readonly T[])[], index: number): PayloadPaginatedDocs<T> {
  const docs = pages[index] ?? []
  const hasNextPage = index + 1 < pages.length
  const totalDocs = pages.reduce((total, pageDocs) => total + pageDocs.length, 0)

  return {
    docs: [...docs],
    hasNextPage,
    hasPrevPage: index > 0,
    limit: 100,
    nextPage: hasNextPage ? index + 2 : null,
    page: index + 1,
    pagingCounter: 1,
    prevPage: index > 0 ? index : null,
    totalDocs,
    totalPages: Math.max(pages.length, 1),
  }
}

function payloadPaths(): string[] {
  return vi.mocked(payloadFetch).mock.calls.map((call) => String(call[0]))
}
