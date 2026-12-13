import type { Review } from '@plotline/payload-types'

import {
  buildReviewSearchParams,
  type ReviewSearchOverrides,
} from '@/features/reviews/services/build-review-search-params'
import {
  assembleNewestReviewsPage,
  newestReviewPageWindows,
  type NewestReviewSlice,
} from '@/features/reviews/services/newest-review-page'
import {
  type NormalizedReviewListFilters,
  normalizeReviewListFilters,
  type ReviewListQuery,
  type ReviewsPage,
} from '@/features/reviews/services/review-list'
import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

/**
 * One page of the signed-in profile's reviews.
 *
 * `depth` is 1 so each row's media includes the poster, release date, type,
 * TMDB id, and vote average. Filters are media type, an exact stored rating, a
 * title search (and the body when `written` is true), sort, and whether the
 * body is written. `page` and `pageSize` read past the first 100 docs. Page
 * size defaults to 100 and can be as large as 1,000.
 *
 * `newest` loads reviews that have a watch date first, then reviews that have
 * none. One Payload `ORDER BY watchedAt DESC` would put the undated rows first.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param filters - List filters. Omitted fields use the first page, 100 rows, and recently rated
 * @returns The Payload page, including totals for the active filters
 * @throws {PayloadClientError} When the Payload request fails
 */
export async function getReviews(
  clerkUserId: string,
  filters?: ReviewListQuery,
): Promise<ReviewsPage> {
  const normalized = normalizeReviewListFilters(filters)

  if (normalized.sort === 'newest') {
    return getNewestReviews(clerkUserId, normalized)
  }

  const result = await fetchReviewPage(clerkUserId, normalized)
  const { docs, hasNextPage, limit, page, totalDocs, totalPages } = result

  return { docs, hasNextPage, limit, page, totalDocs, totalPages }
}

// One Payload reviews page. Overrides replace the page, sort, or watch-date filter.
async function fetchReviewPage(
  clerkUserId: string,
  filters: NormalizedReviewListFilters,
  overrides?: ReviewSearchOverrides,
): Promise<PayloadPaginatedDocs<Review>> {
  return payloadFetch<PayloadPaginatedDocs<Review>>('/api/reviews', {
    clerkUserId,
    method: 'GET',
    searchParams: buildReviewSearchParams(filters, overrides),
  })
}

// Docs for one dated or undated window. A window can span two Payload pages.
async function fetchReviewSlice(
  clerkUserId: string,
  filters: NormalizedReviewListFilters,
  slice: NewestReviewSlice,
  overrides: ReviewSearchOverrides,
): Promise<Review[]> {
  const { pageSize } = filters
  const { count, start } = slice

  if (count <= 0 || pageSize <= 0) {
    return []
  }

  const firstPage = Math.floor(start / pageSize) + 1
  const lastPage = Math.floor((start + count - 1) / pageSize) + 1
  const pages = await Promise.all(
    Array.from({ length: lastPage - firstPage + 1 }, (_, index) =>
      fetchReviewPage(clerkUserId, filters, {
        ...overrides,
        page: firstPage + index,
        pageSize,
      }),
    ),
  )
  const offset = start % pageSize

  return pages.flatMap((result) => result.docs).slice(offset, offset + count)
}

// Newest-first page. Dated watches come from one query; missing dates follow by updatedAt.
async function getNewestReviews(
  clerkUserId: string,
  filters: NormalizedReviewListFilters,
): Promise<ReviewsPage> {
  const { page, pageSize } = filters
  const [datedPage, undatedCount] = await Promise.all([
    fetchReviewPage(clerkUserId, filters, {
      page,
      pageSize,
      sort: 'newest',
      watchedAt: 'present',
    }),
    fetchReviewPage(clerkUserId, filters, {
      page: 1,
      pageSize: 1,
      sort: 'recently-rated',
      watchedAt: 'missing',
    }),
  ])
  const windows = newestReviewPageWindows({
    datedTotal: datedPage.totalDocs,
    page,
    pageSize,
    undatedTotal: undatedCount.totalDocs,
  })
  const datedDocs = windows.dated ? datedPage.docs.slice(0, windows.dated.count) : []
  const undatedDocs = windows.undated
    ? await fetchReviewSlice(clerkUserId, filters, windows.undated, {
        sort: 'recently-rated',
        watchedAt: 'missing',
      })
    : []

  return assembleNewestReviewsPage({
    datedDocs,
    page,
    pageSize,
    totalDocs: windows.totalDocs,
    undatedDocs,
  })
}
