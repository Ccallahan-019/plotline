import { buildSearchParams } from '@/lib/api/build-search-params'
import { fetchJson } from '@/lib/api/fetch-json'

import type {
  DeleteReviewResult,
  ReviewWriteResult,
  UpdateReviewInput,
  UpsertReviewInput,
} from './parse-review-write'
import type { RatingSummary } from './rating-summary'

import { type ReviewListQuery, reviewListSearchParams, type ReviewsPage } from './review-list'

/**
 * Removes one review through the reviews BFF route.
 *
 * @param reviewId - Review to delete
 * @returns The id of the deleted review
 * @throws {FetchJsonError} When the BFF or Payload rejects the delete
 */
export function deleteReview(reviewId: number): Promise<DeleteReviewResult> {
  return fetchJson<DeleteReviewResult>(reviewPath(reviewId), {
    method: 'DELETE',
  })
}

/**
 * Loads one page of the signed-in user's reviews.
 *
 * @param filters - List filters. Omitted fields use the first page, 100 rows, and recently rated
 * @returns The page, including totals for the active filters
 * @throws {FetchJsonError} When the BFF rejects the query
 */
export function fetchReviews(filters?: ReviewListQuery): Promise<ReviewsPage> {
  return fetchJson<ReviewsPage>(`/api/reviews${buildSearchParams(reviewListSearchParams(filters))}`)
}

/**
 * Loads unfiltered rating totals.
 *
 * List filters are not sent. The totals count every review on the profile.
 *
 * @returns Counts, means, and crowd copy
 * @throws {FetchJsonError} When the BFF rejects the summary
 */
export function fetchReviewSummary(): Promise<RatingSummary> {
  return fetchJson<RatingSummary>('/api/reviews/summary')
}

/**
 * Patches one review through the reviews BFF route.
 *
 * The id is the path. Omitted fields stay unchanged.
 *
 * @param input - Review id and the fields to change
 * @returns The updated review
 * @throws {FetchJsonError} When the BFF or Payload rejects the update
 */
export function patchReview(input: UpdateReviewInput): Promise<ReviewWriteResult> {
  const { reviewId, ...patch } = input

  return fetchJson<ReviewWriteResult>(reviewPath(reviewId), {
    body: JSON.stringify(patch),
    headers: { 'Content-Type': 'application/json' },
    method: 'PATCH',
  })
}

/**
 * Creates or updates a review through the reviews BFF route.
 *
 * An omitted body is not sent, so an existing review keeps its text.
 *
 * @param input - Media id, rating, and any review fields to set
 * @returns The created or updated review
 * @throws {FetchJsonError} When the BFF or Payload rejects the upsert
 */
export function putReview(input: UpsertReviewInput): Promise<ReviewWriteResult> {
  return fetchJson<ReviewWriteResult>('/api/reviews', {
    body: JSON.stringify(input),
    headers: { 'Content-Type': 'application/json' },
    method: 'PUT',
  })
}

// Same-origin BFF path for one review.
function reviewPath(reviewId: number): string {
  return `/api/reviews/${encodeURIComponent(String(reviewId))}`
}
