import type { Review } from '@plotline/payload-types'
import type { MediaType } from '@plotline/shared/constants'

/** Named sorts the reviews list accepts. My Ratings defaults to `recently-rated`. My Reviews asks for `newest`. */
export const REVIEW_LIST_SORTS = [
  'highest',
  'lowest',
  'newest',
  'oldest-rated',
  'oldest-watched',
  'recently-rated',
  'title',
] as const

export type ReviewListSort = (typeof REVIEW_LIST_SORTS)[number]

/** My Ratings default. `updatedAt` descending. */
export const DEFAULT_REVIEW_LIST_SORT: ReviewListSort = 'recently-rated'

/** First page when `page` is omitted. */
export const DEFAULT_REVIEW_PAGE = 1

/**
 * Rows per page when `pageSize` is omitted.
 *
 * One response is no longer the whole list. Later rows use `page`.
 */
export const DEFAULT_REVIEW_PAGE_SIZE = 100

/** Largest page the list route will load. Further rows use `page`. */
export const MAX_REVIEW_PAGE_SIZE = 1000

/** Longest `q` accepted, so a title search cannot turn into a huge Payload URL. */
export const MAX_REVIEW_SEARCH_LENGTH = 200

/**
 * List filters after defaults are filled in.
 *
 * `null` means the filter is off. The query key always has the same fields, so
 * "first page, recently rated" is one cache entry.
 */
export type NormalizedReviewListFilters = {
  mediaType: MediaType | null
  page: number
  pageSize: number
  q: null | string
  rating: null | number
  sort: ReviewListSort
  written: boolean | null
}

/** Filters for one reviews page. Omitted fields use the defaults. */
export type ReviewListQuery = {
  mediaType?: MediaType
  page?: number
  pageSize?: number
  q?: string
  rating?: number
  sort?: ReviewListSort
  written?: boolean
}

/** One page of reviews. `depth` 1 leaves poster, release date, type, TMDB id, and vote average on `media`. */
export type ReviewsPage = {
  docs: Review[]
  hasNextPage: boolean
  limit: number
  page: number
  totalDocs: number
  totalPages: number
}

/** First page for a profile that has no reviews. */
export const EMPTY_REVIEWS_PAGE: ReviewsPage = {
  docs: [],
  hasNextPage: false,
  limit: DEFAULT_REVIEW_PAGE_SIZE,
  page: DEFAULT_REVIEW_PAGE,
  totalDocs: 0,
  totalPages: 1,
}

/**
 * True when a query-key entry is a normalized reviews filter.
 *
 * Cache updates read the key back. A key that is not this shape is left alone.
 *
 * @param value - The third entry of a `['reviews', 'list', filters]` key
 * @returns Whether `value` can be used as list filters
 */
export function isNormalizedReviewListFilters(
  value: unknown,
): value is NormalizedReviewListFilters {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const filters = value as Record<string, unknown>
  const { mediaType, page, pageSize, q, rating, sort, written } = filters

  return (
    (mediaType === null || mediaType === 'movie' || mediaType === 'tv') &&
    typeof page === 'number' &&
    Number.isInteger(page) &&
    page >= 1 &&
    typeof pageSize === 'number' &&
    Number.isInteger(pageSize) &&
    pageSize >= 1 &&
    (q === null || typeof q === 'string') &&
    (rating === null || typeof rating === 'number') &&
    isReviewListSort(sort) &&
    (written === null || typeof written === 'boolean')
  )
}

// True when `value` is one of the named list sorts.
export function isReviewListSort(value: unknown): value is ReviewListSort {
  return REVIEW_LIST_SORTS.some((sort) => sort === value)
}

/**
 * Fills the list defaults and trims the search text.
 *
 * An empty or whitespace-only `q` is no search. Page and page size are left as
 * given; the route rejects a page size above the maximum before this runs.
 *
 * @param query - Filters from the route or a hook. Omitted fields use the defaults
 * @returns Filters with a page, page size, sort, and nulls for unused filters
 */
export function normalizeReviewListFilters(query?: ReviewListQuery): NormalizedReviewListFilters {
  const { mediaType, page, pageSize, q, rating, sort, written } = query ?? {}
  const trimmedQuery = q?.trim() ?? ''

  return {
    mediaType: mediaType ?? null,
    page: page ?? DEFAULT_REVIEW_PAGE,
    pageSize: pageSize ?? DEFAULT_REVIEW_PAGE_SIZE,
    q: trimmedQuery.length > 0 ? trimmedQuery : null,
    rating: rating ?? null,
    sort: sort ?? DEFAULT_REVIEW_LIST_SORT,
    written: written ?? null,
  }
}

/**
 * BFF query string for one reviews page.
 *
 * Names match `parseReviewsQuery`. Unused filters are left unset so they are
 * omitted from the URL.
 *
 * @param query - Filters from the list hook
 * @returns `page`, `pageSize`, `sort`, and any active filter
 */
export function reviewListSearchParams(
  query?: ReviewListQuery,
): Record<string, number | string | undefined> {
  const { mediaType, page, pageSize, q, rating, sort, written } = normalizeReviewListFilters(query)

  return {
    mediaType: mediaType ?? undefined,
    page,
    pageSize,
    q: q ?? undefined,
    rating: rating ?? undefined,
    sort,
    written: written == null ? undefined : String(written),
  }
}
