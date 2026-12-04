import type { LibraryItem } from '@plotline/payload-types'

import { DEFAULT_LIBRARY_SORT, type LibrarySort } from '../types'

export type LibraryItemPage = {
  docs: LibraryItem[]
  limit: number
  page: number
  totalDocs: number
  totalPages: number
}

/**
 * One grid page from library rows that were already filtered.
 *
 * An empty list is one empty page. A page past the end keeps the requested page
 * number and returns no rows. `totalPages` is at least 1.
 *
 * @param items - Rows in display order
 * @param page - 1-based page to return
 * @param pageSize - Rows per page
 * @returns The slice plus the counts the grid reads
 */
export function sliceLibraryItemPage(
  items: readonly LibraryItem[],
  page: number,
  pageSize: number,
): LibraryItemPage {
  const totalDocs = items.length
  const totalPages = totalDocs === 0 ? 1 : Math.ceil(totalDocs / pageSize)
  const start = (page - 1) * pageSize

  return {
    docs: items.slice(start, start + pageSize),
    limit: pageSize,
    page,
    totalDocs,
    totalPages,
  }
}

/**
 * Library rows in the same order as Payload's postgres sort.
 *
 * The sort field is descending. Postgres treats nulls as larger than any timestamp
 * under `DESC`, which is what Payload emits through Drizzle, so a missing timestamp
 * comes first. Payload then breaks ties with `createdAt` descending unless that field
 * is already the sort. Equal timestamps keep the higher id first so a merged chunk
 * list does not depend on which request returned first.
 *
 * @param items - Rows to order. The input array is left unchanged
 * @param sort - Grid sort. Defaults to recently watched
 * @returns A new array in display order
 */
export function sortLibraryItems(
  items: readonly LibraryItem[],
  sort: LibrarySort = DEFAULT_LIBRARY_SORT,
): LibraryItem[] {
  return [...items].sort((left, right) => compareLibraryItems(left, right, sort))
}

// Descending ISO timestamps. A missing value sorts first, matching Postgres `DESC`.
function compareIsoDescending(
  left: null | string | undefined,
  right: null | string | undefined,
): number {
  if (left == null && right == null) {
    return 0
  }

  if (left == null) {
    return -1
  }

  if (right == null) {
    return 1
  }

  if (left === right) {
    return 0
  }

  return left < right ? 1 : -1
}

// Payload sort, then `createdAt` when that is not already the sort, then id.
function compareLibraryItems(left: LibraryItem, right: LibraryItem, sort: LibrarySort): number {
  const bySort = compareIsoDescending(
    librarySortTimestamp(left, sort),
    librarySortTimestamp(right, sort),
  )

  if (bySort !== 0) {
    return bySort
  }

  const { createdAt: leftCreatedAt, id: leftId } = left
  const { createdAt: rightCreatedAt, id: rightId } = right

  if (sort !== 'recently-added') {
    const byCreatedAt = compareIsoDescending(leftCreatedAt, rightCreatedAt)

    if (byCreatedAt !== 0) {
      return byCreatedAt
    }
  }

  return rightId - leftId
}

// Timestamp Payload sorts for this grid option. A missing optional date is null.
function librarySortTimestamp(item: LibraryItem, sort: LibrarySort): null | string {
  const { completedAt, createdAt, lastWatchedAt, startedAt, updatedAt } = item

  switch (sort) {
    case 'completed':
      return completedAt ?? null
    case 'recently-added':
      return createdAt
    case 'recently-updated':
      return updatedAt
    case 'recently-watched':
      return lastWatchedAt ?? null
    case 'started':
      return startedAt ?? null
    default: {
      const unhandled: never = sort

      return unhandled
    }
  }
}
