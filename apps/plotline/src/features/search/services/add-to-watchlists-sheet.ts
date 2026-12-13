import { MAX_ADD_TO_LISTS_MEMBERSHIPS, MAX_ADD_TO_LISTS_TITLES } from '@plotline/shared/constants'

import type { AddToListTmdbMediaInput } from '@/features/library/types/mutations'

import { toAddToListTmdbMediaInput } from '@/features/library/add-to-list/services/to-add-to-list-media-input'

import type { SelectedSearchTitle } from './selected-search-titles'

const EMPTY_ADD_TITLES_RESULT: AddTitlesToWatchlistsResult = {
  alreadyPresent: 0,
  created: 0,
  watchlistSlugs: [],
}

const EMPTY_WATCHLIST_OVERLAP_COUNTS: ReadonlyMap<number, number> = new Map()

export type AddTitlesToWatchlistsInput = {
  titles: AddToListTmdbMediaInput[]
  watchlistIds: number[]
}

export type AddTitlesToWatchlistsResult = {
  alreadyPresent: number
  created: number
  watchlistSlugs: string[]
}

export type AddTitlesToWatchlistsToast = {
  description: string
  message: string
  tone: 'neutral' | 'success'
}

export type AddToWatchlistsListState<T> =
  | {
      isRetrying: boolean
      status: 'error'
    }
  | {
      sections: AddToWatchlistsSection<T>[]
      status: 'ready'
    }
  | {
      status: 'empty'
    }
  | {
      status: 'loading'
    }

export type AddToWatchlistsSection<T> = {
  lists: readonly T[]
  title: 'Challenges' | 'Watchlists'
}

export type OverlapCountsStatus = 'error' | 'loading' | 'ready'

export type WatchlistMembershipCount = {
  count: number
  watchlistId: number
}

export type WatchlistsByKind<T> = {
  challenges: T[]
  watchlists: T[]
}

type SelectedLibraryItemSource = {
  libraryItemId?: number
}

type WatchlistQuerySnapshot<T> = {
  data: T[] | undefined
  errorUpdateCount: number
  isFetching: boolean
  isPending: boolean
}

/**
 * Toast copy for a finished batch add.
 *
 * A full add created every membership. A partial add created some and found
 * others already on a selected list. A no-op created none.
 *
 * @param result - Created and already-present membership totals
 * @returns The message, description, and whether the toast is a success
 */
export function addTitlesToWatchlistsToast(
  result: AddTitlesToWatchlistsResult,
): AddTitlesToWatchlistsToast {
  const { alreadyPresent, created } = result

  if (created > 0 && alreadyPresent === 0) {
    return {
      description: 'The selected titles have been added to your watchlists.',
      message: 'Added to Watchlists',
      tone: 'success',
    }
  }

  if (created > 0) {
    return {
      description: 'The rest have been added to your watchlists.',
      message: 'Some Titles Were Already Listed',
      tone: 'success',
    }
  }

  return {
    description: 'Every selected title was already on every selected list.',
    message: 'Already on These Lists',
    tone: 'neutral',
  }
}

/**
 * Sections that have at least one list.
 *
 * Watchlists come first, then challenges. A group with no rows is left out.
 *
 * @param groups - Lists already split by `challenge.enabled`
 * @returns The sections the sheet renders
 */
export function addToWatchlistsSections<T>(
  groups: WatchlistsByKind<T>,
): AddToWatchlistsSection<T>[] {
  const { challenges, watchlists } = groups
  const sections: AddToWatchlistsSection<T>[] = []

  if (watchlists.length > 0) {
    sections.push({
      lists: watchlists,
      title: 'Watchlists',
    })
  }

  if (challenges.length > 0) {
    sections.push({
      lists: challenges,
      title: 'Challenges',
    })
  }

  return sections
}

/**
 * Why Add Titles cannot submit this selection, or null when it is allowed.
 *
 * The server rejects more than `MAX_ADD_TO_LISTS_TITLES` titles, and more than
 * `MAX_ADD_TO_LISTS_MEMBERSHIPS` title and list pairs. The sheet blocks those
 * submits so it does not load details for a batch that will be refused.
 *
 * @param selectedCount - Titles chosen on the search page
 * @param checkedCount - Watchlists checked in the sheet
 * @returns The limit message, or null when the selection can be submitted
 */
export function addToWatchlistsSelectionError(
  selectedCount: number,
  checkedCount: number,
): null | string {
  if (selectedCount > MAX_ADD_TO_LISTS_TITLES) {
    return `You can add up to ${MAX_ADD_TO_LISTS_TITLES} titles at a time.`
  }

  if (selectedCount * checkedCount > MAX_ADD_TO_LISTS_MEMBERSHIPS) {
    return `Titles times lists can't exceed ${MAX_ADD_TO_LISTS_MEMBERSHIPS}. Choose fewer titles or lists.`
  }

  return null
}

/**
 * Selected titles already on one watchlist.
 *
 * A watchlist missing from the count map has no overlap.
 *
 * @param counts - Watchlist id to overlap count
 * @param watchlistId - List the row is rendering
 * @returns The overlap count, or `0` when the id is absent
 */
export function alreadyOnListCount(
  counts: ReadonlyMap<number, number>,
  watchlistId: number,
): number {
  return counts.get(watchlistId) ?? 0
}

/**
 * Overlap hint for one list.
 *
 * `0` and a missing count stay quiet. Any selected title already on the list
 * uses `X of Y already on this list`, where Y is the full selection.
 *
 * @param alreadyOnList - Selected titles that already belong to the list
 * @param selectedCount - Titles chosen on the search page
 * @returns The hint, or null when none of the selection is on the list
 */
export function alreadyOnListHint(
  alreadyOnList: number | undefined,
  selectedCount: number,
): null | string {
  if (alreadyOnList == null || alreadyOnList <= 0) {
    return null
  }

  return `${alreadyOnList} of ${selectedCount} already on this list`
}

/**
 * Reads the batch add response.
 *
 * Missing counts become `0` and missing slugs become an empty list, so a
 * successful write can still refresh caches when the payload is partial.
 *
 * @param value - JSON body from `POST /api/library/add-to-lists`
 * @returns Created and already-present totals, plus watchlist slugs
 */
export function normalizeAddTitlesToWatchlistsResult(value: unknown): AddTitlesToWatchlistsResult {
  if (typeof value !== 'object' || value === null) {
    return { ...EMPTY_ADD_TITLES_RESULT }
  }

  const { alreadyPresent, created, watchlistSlugs } = value as {
    alreadyPresent?: unknown
    created?: unknown
    watchlistSlugs?: unknown
  }

  return {
    alreadyPresent: nonNegativeInteger(alreadyPresent),
    created: nonNegativeInteger(created),
    watchlistSlugs: slugList(watchlistSlugs),
  }
}

/**
 * Counts to render for the current selection.
 *
 * Titles that are not in the library are already known to be on no list, so
 * the map is empty without a request. A query with no data yet also yields an
 * empty map, which hides every hint until the counts arrive. A map from an
 * earlier success stays visible when a later refetch fails.
 *
 * @param libraryItemIds - Selected titles that already have a library item
 * @param counts - Map from the count query, including data kept after a failed refetch
 * @returns Watchlist id to overlap count
 */
export function overlapCountsForSelection(
  libraryItemIds: readonly number[],
  counts: ReadonlyMap<number, number> | undefined,
): ReadonlyMap<number, number> {
  if (libraryItemIds.length === 0 || counts == null) {
    return EMPTY_WATCHLIST_OVERLAP_COUNTS
  }

  return counts
}

/**
 * Whether overlap hints can be shown yet.
 *
 * No library items means every list is already known to be clear. A query that
 * has data is ready, including data kept after a failed refetch. A failure
 * with no data is an error so the sheet can say the hints are missing, and it
 * stays one while the query is retried.
 * Anything else is still loading, and hints stay hidden.
 *
 * @param libraryItemIds - Selected titles that already have a library item
 * @param isError - The count query failed and has no data to keep
 * @param isSuccess - The count query has data, including data kept after a failed refetch
 * @returns `ready`, `error`, or `loading`
 */
export function overlapCountsStatus(
  libraryItemIds: readonly number[],
  isError: boolean,
  isSuccess: boolean,
): OverlapCountsStatus {
  if (libraryItemIds.length === 0 || isSuccess) {
    return 'ready'
  }

  if (isError) {
    return 'error'
  }

  return 'loading'
}

/**
 * Checks the watchlist membership count response.
 *
 * @param value - JSON body from the membership count query
 * @returns One entry per watchlist the response included
 * @throws When the body is not an array of `{ watchlistId, count }`
 */
export function parseWatchlistMembershipCounts(value: unknown): WatchlistMembershipCount[] {
  if (!Array.isArray(value)) {
    throw new Error('Watchlist membership counts must be an array')
  }

  return value.map((entry) => {
    if (!isWatchlistMembershipCount(entry)) {
      throw new Error('Watchlist membership count is invalid')
    }

    const { count, watchlistId } = entry

    return { count, watchlistId }
  })
}

/**
 * Library item ids to send with the overlap query.
 *
 * Titles that are not in the library are left out. Ids are unique and sorted
 * so the same selection shares one cache entry.
 *
 * @param titles - Selected search titles
 * @returns Sorted library item ids
 */
export function selectedLibraryItemIds(titles: readonly SelectedLibraryItemSource[]): number[] {
  const ids = new Set<number>()

  for (const title of titles) {
    const { libraryItemId } = title

    if (libraryItemId !== undefined) {
      ids.add(libraryItemId)
    }
  }

  return [...ids].sort((left, right) => left - right)
}

/**
 * Sets whether a watchlist checkbox is checked.
 *
 * A request that already matches the set returns the same set.
 *
 * @param selected - Checked watchlist ids
 * @param watchlistId - List to add or remove
 * @param isChecked - Whether the list should be checked
 * @returns The next checked set
 */
export function setWatchlistChecked(
  selected: ReadonlySet<number>,
  watchlistId: number,
  isChecked: boolean,
): ReadonlySet<number> {
  if (selected.has(watchlistId) === isChecked) {
    return selected
  }

  const next = new Set(selected)

  if (isChecked) {
    next.add(watchlistId)
  } else {
    next.delete(watchlistId)
  }

  return next
}

/**
 * Splits lists into watchlists and challenges.
 *
 * A list is a challenge when `challenge.enabled` is true. Missing, null, and
 * false stay watchlists, including system lists such as Watchlist and
 * Currently Watching. Each group keeps the input order. An empty group is an
 * empty array so the sheet can omit that section.
 *
 * @param watchlists - Lists the profile can add to
 * @returns The watchlist section and the challenge section
 */
export function splitWatchlistsByKind<T extends object>(
  watchlists: readonly T[],
): WatchlistsByKind<T> {
  const challenges: T[] = []
  const lists: T[] = []

  for (const watchlist of watchlists) {
    if (isChallengeList(watchlist)) {
      challenges.push(watchlist)
    } else {
      lists.push(watchlist)
    }
  }

  return {
    challenges,
    watchlists: lists,
  }
}

/**
 * Batch add body for the selected titles and the checked lists.
 *
 * Each title is sent as the TMDB fields `resolveMedia` already accepts. The
 * sheet does not send a status or a note; the server creates a missing library
 * row as planned.
 *
 * @param titles - Selected search titles
 * @param watchlistIds - Checked watchlist ids
 * @returns The `POST /api/library/add-to-lists` body
 * @throws When a selected title has no TMDB id
 */
export function toAddTitlesToWatchlistsInput(
  titles: readonly SelectedSearchTitle[],
  watchlistIds: readonly number[],
): AddTitlesToWatchlistsInput {
  return {
    titles: titles.map((title) => {
      const { media } = title

      return toAddToListTmdbMediaInput(media)
    }),
    watchlistIds: [...watchlistIds],
  }
}

/**
 * Chooses what the sheet body renders for the watchlist query.
 *
 * A failure with no data stays on the error state while a retry is in flight,
 * even though the query reports pending again. Otherwise pending, including the
 * moment before the request starts, is loading.
 * Data from an earlier success stays on screen when a later refetch fails.
 * An empty list is empty. Any other list is split into sections.
 *
 * @param snapshot.data - Watchlists loaded so far, including data kept after a failed refetch
 * @param snapshot.errorUpdateCount - Failed fetches so far. Ignored when `data` is present
 * @param snapshot.isFetching - A request is in flight, including a retry
 * @param snapshot.isPending - The query has no data yet
 * @returns The body state, in error, loading, empty, then ready order
 */
export function toAddToWatchlistsListState<T extends object>(
  snapshot: WatchlistQuerySnapshot<T>,
): AddToWatchlistsListState<T> {
  const { data, errorUpdateCount, isFetching, isPending } = snapshot

  if (errorUpdateCount > 0 && data == null) {
    return {
      isRetrying: isFetching,
      status: 'error',
    }
  }

  if (isPending) {
    return { status: 'loading' }
  }

  if (data == null || data.length === 0) {
    return { status: 'empty' }
  }

  return {
    sections: addToWatchlistsSections(splitWatchlistsByKind(data)),
    status: 'ready',
  }
}

/**
 * Builds a watchlist id to overlap count map.
 *
 * A repeated watchlist id keeps the later count.
 *
 * @param counts - Rows from the membership count query
 * @returns The map the sheet rows read
 */
export function watchlistOverlapCounts(
  counts: readonly WatchlistMembershipCount[],
): ReadonlyMap<number, number> {
  return new Map(
    counts.map((entry) => {
      const { count, watchlistId } = entry

      return [watchlistId, count] as const
    }),
  )
}

// True when `challenge.enabled` is true. Missing and disabled settings stay watchlists.
function isChallengeList(watchlist: object): boolean {
  if (!('challenge' in watchlist)) {
    return false
  }

  const { challenge } = watchlist

  if (typeof challenge !== 'object' || challenge === null || !('enabled' in challenge)) {
    return false
  }

  return challenge.enabled === true
}

// True when the value is a non-negative integer.
function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

// True when the entry has a watchlist id and a non-negative count.
function isWatchlistMembershipCount(value: unknown): value is WatchlistMembershipCount {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const { count, watchlistId } = value as { count?: unknown; watchlistId?: unknown }

  return isNonNegativeInteger(count) && isNonNegativeInteger(watchlistId)
}

// A non-negative integer, or `0` when the value is missing or invalid.
function nonNegativeInteger(value: unknown): number {
  if (!isNonNegativeInteger(value)) {
    return 0
  }

  return value
}

// String slugs, dropping anything that is not a non-empty string.
function slugList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter((slug): slug is string => typeof slug === 'string' && slug.length > 0)
}
