import type { NormalizedReviewListFilters, ReviewListSort } from './review-list'

type WhereField = {
  field: string
  operator: WhereOperator
  value: number | string
}

type WhereNode = { and: WhereNode[] } | { or: WhereNode[] } | WhereField

type WhereOperator = 'equals' | 'exists' | 'like' | 'not_equals'

/**
 * Payload sort for each named list sort.
 *
 * The id tie-break keeps offset pages from skipping a row when two reviews
 * share a rating, title, or timestamp. `newest` is only sent for reviews that
 * have a watch date. Postgres puts nulls first on `DESC`, so the list loader
 * asks for missing dates in a second query instead of this sort.
 */
const REVIEW_LIST_SORT_FIELDS = {
  highest: '-rating,-updatedAt,-id',
  lowest: 'rating,-updatedAt,-id',
  newest: '-watchedAt,-updatedAt,-id',
  'oldest-rated': 'updatedAt,id',
  'oldest-watched': 'watchedAt,updatedAt,id',
  'recently-rated': '-updatedAt,-id',
  title: 'media.title,id',
} as const satisfies Record<ReviewListSort, string>

/** Page, sort, or watch-date overrides for one Payload reviews query. */
export type ReviewSearchOverrides = {
  page?: number
  pageSize?: number
  sort?: ReviewListSort
  watchedAt?: WatchedAtPresence
}

/** Whether the query keeps reviews with a watch date or only those without one. */
export type WatchedAtPresence = 'missing' | 'present'

/**
 * Payload query string for one page of reviews.
 *
 * `depth` is 1 so poster, release date, type, TMDB id, and vote average are on
 * the media. `written=true` keeps a non-empty body. Payload cannot trim, so a
 * whitespace-only body still counts as written; review writes store that as null.
 * Search uses `like` on the media title, and also on the body when the page is
 * the written list. `overrides.watchedAt` adds a date filter without changing
 * the caller's other filters.
 *
 * @param filters - Normalized list filters
 * @param overrides - Page, sort, or watch-date constraint for a split newest query
 * @returns REST params, including `where` clauses for every active filter
 */
export function buildReviewSearchParams(
  filters: NormalizedReviewListFilters,
  overrides?: ReviewSearchOverrides,
): Record<string, number | string> {
  const { page, pageSize, sort } = filters
  const {
    page: pageOverride,
    pageSize: pageSizeOverride,
    sort: sortOverride,
    watchedAt,
  } = overrides ?? {}
  const searchParams: Record<string, number | string> = {
    depth: 1,
    limit: pageSizeOverride ?? pageSize,
    page: pageOverride ?? page,
    sort: REVIEW_LIST_SORT_FIELDS[sortOverride ?? sort],
  }
  const clauses = reviewWhereClauses(filters, watchedAt)
  const [onlyClause] = clauses

  if (clauses.length === 1 && onlyClause) {
    appendWhere(searchParams, 'where', onlyClause)
  } else if (clauses.length > 1) {
    appendWhere(searchParams, 'where', { and: clauses })
  }

  return searchParams
}

// Writes one Payload where node onto the query string.
function appendWhere(
  params: Record<string, number | string>,
  prefix: string,
  node: WhereNode,
): void {
  if ('and' in node) {
    node.and.forEach((child, index) => {
      appendWhere(params, `${prefix}[and][${index}]`, child)
    })

    return
  }

  if ('or' in node) {
    node.or.forEach((child, index) => {
      appendWhere(params, `${prefix}[or][${index}]`, child)
    })

    return
  }

  const { field, operator, value } = node

  params[`${prefix}[${field}][${operator}]`] = value
}

// One field comparison.
function fieldClause(field: string, operator: WhereOperator, value: number | string): WhereField {
  return { field, operator, value }
}

// Filters that must all match. The body is searched only on the written list.
function reviewWhereClauses(
  filters: NormalizedReviewListFilters,
  watchedAt?: WatchedAtPresence,
): WhereNode[] {
  const { mediaType, q, rating, written } = filters

  return [
    ...(mediaType ? [fieldClause('media.mediaType', 'equals', mediaType)] : []),
    ...(rating != null ? [fieldClause('rating', 'equals', rating)] : []),
    ...writtenClauses(written),
    ...(q ? [searchClause(q, written)] : []),
    ...watchedAtClauses(watchedAt),
  ]
}

// Title search, plus the body when the caller asked for written reviews.
function searchClause(q: string, written: boolean | null): WhereNode {
  const title = fieldClause('media.title', 'like', q)

  if (written !== true) {
    return title
  }

  return {
    or: [title, fieldClause('body', 'like', q)],
  }
}

// A watch date, no watch date, or no date filter.
function watchedAtClauses(watchedAt?: WatchedAtPresence): WhereNode[] {
  if (watchedAt === 'present') {
    return [fieldClause('watchedAt', 'exists', 'true')]
  }

  if (watchedAt === 'missing') {
    return [fieldClause('watchedAt', 'exists', 'false')]
  }

  return []
}

// A non-empty body, an empty body, or no body filter.
function writtenClauses(written: boolean | null): WhereNode[] {
  if (written === true) {
    return [fieldClause('body', 'exists', 'true'), fieldClause('body', 'not_equals', '')]
  }

  if (written === false) {
    return [
      {
        or: [fieldClause('body', 'exists', 'false'), fieldClause('body', 'equals', '')],
      },
    ]
  }

  return []
}
