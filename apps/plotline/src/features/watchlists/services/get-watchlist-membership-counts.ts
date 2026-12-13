import 'server-only'

import { appendInFilter } from '@/lib/payload/append-in-filter'
import { fetchAllPages } from '@/lib/payload/fetch-all-pages'
import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

// Matches the batch add cap so one `in` filter stays within a normal query string.
const MAX_LIBRARY_ITEM_IDS = 100

// Short pages stay under Payload's limit cap. `fetchAllPages` loads the rest.
const MEMBERSHIP_COUNT_PAGE_SIZE = 100

export type ParsedWatchlistMembershipCountIds =
  | { error: string; ok: false }
  | { ids: number[]; ok: true }

export type WatchlistMembershipCount = {
  count: number
  watchlistId: number
}

type IdDoc = {
  id: number
}

type MembershipRef = {
  libraryItem: { id: number } | number
  watchlist: { id: number } | number
}

/**
 * Counts selected library items already on each watchlist for one profile.
 *
 * The Clerk user id is resolved to a profile, then only that profile's library
 * items are kept. Ids that are missing or belong to someone else count as on no
 * list. Memberships for the owned ids are loaded with `where[libraryItem][in]`
 * and grouped by watchlist. A list with none of the selection is omitted.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param libraryItemIds - Library item ids to count. Duplicates and non-positive values are ignored
 * @returns One count per watchlist that already contains at least one owned id, ordered by watchlist id
 * @throws When more than 100 distinct ids are passed, a Payload request fails, or paging does not finish
 */
export async function getWatchlistMembershipCounts(
  clerkUserId: string,
  libraryItemIds: readonly number[],
): Promise<WatchlistMembershipCount[]> {
  const ids = uniqueSortedPositiveIds(libraryItemIds)

  if (ids.length === 0) {
    return []
  }

  if (ids.length > MAX_LIBRARY_ITEM_IDS) {
    throw new Error(`libraryItemIds accepts at most ${MAX_LIBRARY_ITEM_IDS} ids`)
  }

  const profileId = await findProfileId(clerkUserId)

  if (profileId == null) {
    return []
  }

  const ownedIds = await findOwnedLibraryItemIds(clerkUserId, profileId, ids)

  if (ownedIds.length === 0) {
    return []
  }

  const memberships = await loadMemberships(clerkUserId, profileId, ownedIds)

  return countOwnedMemberships(memberships, new Set(ownedIds))
}

/**
 * Reads `libraryItemIds` for the overlap-count route.
 *
 * Blank segments are ignored. Every other segment must be a positive integer.
 * Ids are unique and sorted. More than 100 ids is rejected so the membership
 * query stays one `in` filter.
 *
 * @param value - Raw `libraryItemIds` query value, or `null` when the param is absent
 * @returns The ids to count, or an error message for a 400 response
 */
export function parseWatchlistMembershipCountIds(
  value: null | string,
): ParsedWatchlistMembershipCountIds {
  if (value == null || value.trim() === '') {
    return { error: 'libraryItemIds is required', ok: false }
  }

  const ids = new Set<number>()

  for (const segment of value.split(',')) {
    const token = segment.trim()

    if (token === '') {
      continue
    }

    if (!isPositiveIntegerToken(token)) {
      return { error: 'libraryItemIds must be positive integers', ok: false }
    }

    ids.add(Number(token))
  }

  if (ids.size === 0) {
    return { error: 'libraryItemIds is required', ok: false }
  }

  if (ids.size > MAX_LIBRARY_ITEM_IDS) {
    return {
      error: `libraryItemIds accepts at most ${MAX_LIBRARY_ITEM_IDS} ids`,
      ok: false,
    }
  }

  return {
    ids: [...ids].sort((left, right) => left - right),
    ok: true,
  }
}

/**
 * Counts distinct owned library items on each watchlist.
 *
 * A membership whose library item is outside `ownedLibraryItemIds` is ignored.
 * Watchlists with no remaining memberships are omitted. Rows are ordered by
 * watchlist id so the response is stable.
 *
 * @param memberships - Memberships loaded for the owned library items
 * @param ownedLibraryItemIds - Library item ids confirmed for this profile
 * @returns One count per watchlist that contains at least one owned id
 */
function countOwnedMemberships(
  memberships: readonly MembershipRef[],
  ownedLibraryItemIds: ReadonlySet<number>,
): WatchlistMembershipCount[] {
  const libraryItemsByWatchlist = new Map<number, Set<number>>()

  for (const membership of memberships) {
    const { libraryItem, watchlist } = membership
    const libraryItemId = relationId(libraryItem)
    const watchlistId = relationId(watchlist)

    if (!ownedLibraryItemIds.has(libraryItemId)) {
      continue
    }

    const onList = libraryItemsByWatchlist.get(watchlistId) ?? new Set<number>()

    onList.add(libraryItemId)
    libraryItemsByWatchlist.set(watchlistId, onList)
  }

  return [...libraryItemsByWatchlist.entries()]
    .map(([watchlistId, libraryItemIdsOnList]) => ({
      count: libraryItemIdsOnList.size,
      watchlistId,
    }))
    .sort((left, right) => left.watchlistId - right.watchlistId)
}

/**
 * Confirms which of the requested ids belong to the profile.
 *
 * Read access is not enough on its own: an admin service user can read every
 * profile's library items. The profile id is applied as `where[profile][equals]`
 * so another profile's id cannot be counted.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param profileId - Profile that must own the library items
 * @param libraryItemIds - Requested ids, already unique and sorted
 * @returns Owned ids in ascending order
 * @throws When a Payload request fails or paging does not finish
 */
async function findOwnedLibraryItemIds(
  clerkUserId: string,
  profileId: number,
  libraryItemIds: readonly number[],
): Promise<number[]> {
  const docs = await fetchAllPages<IdDoc>(
    (page) =>
      payloadFetch<PayloadPaginatedDocs<IdDoc>>('/api/library-items', {
        clerkUserId,
        method: 'GET',
        searchParams: ownedLibraryItemSearchParams(profileId, libraryItemIds, page),
      }),
    '/api/library-items',
  )

  return uniqueSortedPositiveIds(docs.map(({ id }) => id))
}

/**
 * Profile id for the Clerk user.
 *
 * An empty result means this user has no profile row yet. A failed request is
 * thrown so a forbidden or unavailable profile lookup is not reported as zero overlap.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @returns The profile id, or `null` when no profile matches
 * @throws When the Payload request fails
 */
async function findProfileId(clerkUserId: string): Promise<null | number> {
  const result = await payloadFetch<PayloadPaginatedDocs<IdDoc>>('/api/profiles', {
    clerkUserId,
    method: 'GET',
    searchParams: {
      depth: 0,
      limit: 1,
      'select[id]': 'true',
      'where[clerkUserId][equals]': clerkUserId,
    },
  })
  const profile = result.docs[0]

  if (profile == null) {
    return null
  }

  const { id } = profile

  return id
}

// True when the token is a base-10 integer above zero that JavaScript can store exactly.
function isPositiveIntegerToken(token: string): boolean {
  if (!/^[1-9]\d*$/.test(token)) {
    return false
  }

  return Number.isSafeInteger(Number(token))
}

/**
 * Loads memberships for the owned library items.
 *
 * `where[libraryItem][in]` is the overlap set. `where[watchlist.owner][equals]`
 * keeps the count on this profile's lists when the service user can read every
 * membership. Sorted by id so offset paging cannot skip a row.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param profileId - Profile that owns the watchlists
 * @param libraryItemIds - Owned library item ids, unique and sorted
 * @returns Memberships that reference those library items
 * @throws When a Payload request fails or paging does not finish
 */
async function loadMemberships(
  clerkUserId: string,
  profileId: number,
  libraryItemIds: readonly number[],
): Promise<MembershipRef[]> {
  return fetchAllPages<MembershipRef>(
    (page) =>
      payloadFetch<PayloadPaginatedDocs<MembershipRef>>('/api/watchlist-memberships', {
        clerkUserId,
        method: 'GET',
        searchParams: membershipSearchParams(profileId, libraryItemIds, page),
      }),
    '/api/watchlist-memberships',
  )
}

/**
 * Payload params for one page of memberships.
 *
 * Depth 0 leaves the watchlist and library item as ids. Only those two fields
 * are selected.
 *
 * @param profileId - Profile that must own the watchlist
 * @param libraryItemIds - Owned library item ids
 * @param page - 1-based page
 * @returns REST params, including `where[libraryItem][in]`
 */
function membershipSearchParams(
  profileId: number,
  libraryItemIds: readonly number[],
  page: number,
): Record<string, number | string> {
  const searchParams: Record<string, number | string> = {
    depth: 0,
    limit: MEMBERSHIP_COUNT_PAGE_SIZE,
    page,
    'select[libraryItem]': 'true',
    'select[watchlist]': 'true',
    sort: 'id',
    'where[watchlist.owner][equals]': profileId,
  }

  appendInFilter(searchParams, 'libraryItem', libraryItemIds)

  return searchParams
}

/**
 * Payload params for one page of library items owned by the profile.
 *
 * Depth 0 and `select[id]` keep the confirmation to ids. Sorted by id so offset
 * paging cannot skip a row.
 *
 * @param profileId - Profile that must own the rows
 * @param libraryItemIds - Requested ids
 * @param page - 1-based page
 * @returns REST params, including `where[id][in]` and `where[profile][equals]`
 */
function ownedLibraryItemSearchParams(
  profileId: number,
  libraryItemIds: readonly number[],
  page: number,
): Record<string, number | string> {
  const searchParams: Record<string, number | string> = {
    depth: 0,
    limit: MEMBERSHIP_COUNT_PAGE_SIZE,
    page,
    'select[id]': 'true',
    sort: 'id',
    'where[profile][equals]': profileId,
  }

  appendInFilter(searchParams, 'id', libraryItemIds)

  return searchParams
}

// Relationship id, whether Payload returned the document or only the id.
function relationId(value: { id: number } | number): number {
  if (typeof value === 'object') {
    const { id } = value

    return id
  }

  return value
}

// Positive integers, without duplicates, in ascending order.
function uniqueSortedPositiveIds(ids: readonly number[]): number[] {
  const unique = new Set<number>()

  for (const id of ids) {
    if (Number.isInteger(id) && id > 0) {
      unique.add(id)
    }
  }

  return [...unique].sort((left, right) => left - right)
}
