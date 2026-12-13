import type { MediaType } from '@plotline/shared/constants'

import {
  DEFAULT_REVIEW_LIST_SORT,
  DEFAULT_REVIEW_PAGE,
  DEFAULT_REVIEW_PAGE_SIZE,
  isReviewListSort,
  MAX_REVIEW_PAGE_SIZE,
  MAX_REVIEW_SEARCH_LENGTH,
  type ReviewListQuery,
  type ReviewListSort,
} from './review-list'
import { isStoredRating, STORED_RATING_ERROR } from './stored-rating'

export type ReviewsQueryResult = { error: string; ok: false } | { ok: true; value: ReviewListQuery }

type ParsedField<T> = { error: string } | { value: T }

/**
 * Reads a reviews list request from the BFF query string.
 *
 * `mediaType` is `movie` or `tv`. `rating` is an exact stored half step.
 * `q` matches the media title, and also the body when `written=true`.
 * `written` is `true` or `false`. `sort` is a named sort:
 *
 * - `recently-rated` (default) — `updatedAt` descending. My Ratings default.
 * - `oldest-rated` — `updatedAt` ascending.
 * - `newest` — a watch date first (`watchedAt` descending, then `updatedAt`). Reviews with no watch date follow, by `updatedAt`. My Reviews default.
 * - `oldest-watched` — `watchedAt` ascending, then `updatedAt`.
 * - `highest` / `lowest` — rating, then recently rated.
 * - `title` — media title.
 *
 * `page` defaults to 1. `pageSize` defaults to 100 and cannot pass 1,000, so a
 * later page is how the list reads past the old 100-doc cap.
 *
 * @param searchParams - Query string from `GET /api/reviews`
 * @returns The list query, or a message for a 400 response
 */
export function parseReviewsQuery(searchParams: URLSearchParams): ReviewsQueryResult {
  const page = parsePage(searchParams.get('page'))

  if ('error' in page) {
    return { error: page.error, ok: false }
  }

  const pageSize = parsePageSize(searchParams.get('pageSize'))

  if ('error' in pageSize) {
    return { error: pageSize.error, ok: false }
  }

  const sort = parseSort(searchParams.get('sort'))

  if ('error' in sort) {
    return { error: sort.error, ok: false }
  }

  const mediaType = parseMediaType(searchParams.get('mediaType'))

  if ('error' in mediaType) {
    return { error: mediaType.error, ok: false }
  }

  const rating = parseRating(searchParams.get('rating'))

  if ('error' in rating) {
    return { error: rating.error, ok: false }
  }

  const written = parseWritten(searchParams.get('written'))

  if ('error' in written) {
    return { error: written.error, ok: false }
  }

  const q = parseSearch(searchParams.get('q'))

  if ('error' in q) {
    return { error: q.error, ok: false }
  }

  return {
    ok: true,
    value: {
      page: page.value,
      pageSize: pageSize.value,
      sort: sort.value,
      ...(mediaType.value ? { mediaType: mediaType.value } : {}),
      ...(q.value ? { q: q.value } : {}),
      ...(rating.value !== undefined ? { rating: rating.value } : {}),
      ...(written.value !== undefined ? { written: written.value } : {}),
    },
  }
}

// `movie` or `tv`. Absent means both.
function parseMediaType(value: null | string): ParsedField<MediaType | undefined> {
  if (value == null) {
    return { value: undefined }
  }

  if (value === 'movie' || value === 'tv') {
    return { value }
  }

  return { error: 'Invalid mediaType' }
}

// A positive page, or the first page when the param is absent.
function parsePage(value: null | string): ParsedField<number> {
  if (value == null) {
    return { value: DEFAULT_REVIEW_PAGE }
  }

  if (!/^\d+$/.test(value)) {
    return { error: 'Invalid page' }
  }

  const page = Number(value)

  if (!Number.isSafeInteger(page) || page < 1) {
    return { error: 'Invalid page' }
  }

  return { value: page }
}

// A page size from 1 through the maximum, or the default when the param is absent.
function parsePageSize(value: null | string): ParsedField<number> {
  if (value == null) {
    return { value: DEFAULT_REVIEW_PAGE_SIZE }
  }

  if (!/^\d+$/.test(value)) {
    return { error: 'Invalid pageSize' }
  }

  const pageSize = Number(value)

  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > MAX_REVIEW_PAGE_SIZE) {
    return { error: 'Invalid pageSize' }
  }

  return { value: pageSize }
}

// An exact stored half step. Absent means every rating.
function parseRating(value: null | string): ParsedField<number | undefined> {
  if (value == null) {
    return { value: undefined }
  }

  if (!/^\d+(\.\d+)?$/.test(value)) {
    return { error: 'Invalid rating' }
  }

  const rating = Number(value)

  if (!isStoredRating(rating)) {
    return { error: STORED_RATING_ERROR }
  }

  return { value: rating }
}

// Trimmed title search. Blank is no search. Longer than the cap is rejected.
function parseSearch(value: null | string): ParsedField<string | undefined> {
  if (value == null) {
    return { value: undefined }
  }

  const trimmed = value.trim()

  if (trimmed.length === 0) {
    return { value: undefined }
  }

  if (trimmed.length > MAX_REVIEW_SEARCH_LENGTH) {
    return { error: 'Search is too long' }
  }

  return { value: trimmed }
}

// A named sort, or recently rated when the param is absent.
function parseSort(value: null | string): ParsedField<ReviewListSort> {
  if (value == null) {
    return { value: DEFAULT_REVIEW_LIST_SORT }
  }

  if (!isReviewListSort(value)) {
    return { error: 'Invalid sort' }
  }

  return { value }
}

// `true` or `false`. Absent means written and rating-only rows together.
function parseWritten(value: null | string): ParsedField<boolean | undefined> {
  if (value == null) {
    return { value: undefined }
  }

  if (value === 'true') {
    return { value: true }
  }

  if (value === 'false') {
    return { value: false }
  }

  return { error: 'Invalid written filter' }
}
