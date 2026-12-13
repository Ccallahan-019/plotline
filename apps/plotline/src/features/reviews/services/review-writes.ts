import { payloadFetch } from '@/lib/payload/payload-fetch'

import type {
  DeleteReviewResult,
  ReviewWriteResult,
  UpdateReviewInput,
  UpsertReviewInput,
} from './parse-review-write'

/**
 * Deletes one review owned by the signed-in profile.
 *
 * Forwards to the owner-scoped Payload route. A missing or unowned id is not found.
 *
 * @param clerkUserId - Clerk user id sent as the profile context
 * @param reviewId - Review row to delete
 * @returns The id of the deleted review
 * @throws {PayloadClientError} When Payload rejects the delete
 */
export async function deleteReview(
  clerkUserId: string,
  reviewId: number,
): Promise<DeleteReviewResult> {
  return payloadFetch<DeleteReviewResult>(profileReviewPath(reviewId), {
    clerkUserId,
    method: 'DELETE',
  })
}

/**
 * Updates rating, body, visibility, or the spoiler flag on one owned review.
 *
 * Forwards the patch to the owner-scoped Payload route. Omitted fields stay as
 * stored. This does not insert a review.
 *
 * @param clerkUserId - Clerk user id sent as the profile context
 * @param input - Review id and the fields to change
 * @returns The updated review
 * @throws {PayloadClientError} When Payload rejects the update
 */
export async function updateReview(
  clerkUserId: string,
  input: UpdateReviewInput,
): Promise<ReviewWriteResult> {
  const { reviewId, ...patch } = input

  return payloadFetch<ReviewWriteResult>(profileReviewPath(reviewId), {
    body: patch,
    clerkUserId,
    method: 'PATCH',
  })
}

/**
 * Creates or updates the signed-in profile's review for one media row.
 *
 * Rating is required. An omitted body is not sent, so Payload keeps the stored
 * text. The media row must already exist.
 *
 * @param clerkUserId - Clerk user id sent as the profile context
 * @param input - Media id, rating, and any review fields to set
 * @returns The created or updated review
 * @throws {PayloadClientError} When Payload rejects the upsert
 */
export async function upsertReview(
  clerkUserId: string,
  input: UpsertReviewInput,
): Promise<ReviewWriteResult> {
  return payloadFetch<ReviewWriteResult>('/api/reviews/profile', {
    body: input,
    clerkUserId,
    method: 'PUT',
  })
}

// Payload custom route for one owned review. The id is path-encoded.
function profileReviewPath(reviewId: number): string {
  return `/api/reviews/profile/${encodeURIComponent(String(reviewId))}`
}
