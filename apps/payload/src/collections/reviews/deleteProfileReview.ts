import type { Review } from '@plotline/payload-types'

import { APIError, type PayloadRequest } from 'payload'

import { runInPayloadTransaction } from '../../utilities/runInPayloadTransaction'

export type DeleteProfileReviewInput = {
  profileId: number
  reviewId: number
}

/**
 * Deletes one review when it belongs to the given profile.
 *
 * A missing id and another profile's id both return null, so the caller can
 * respond not-found for either case. The find and the delete commit together.
 * `overrideAccess` is on, and the profile constraint is the `where` clause.
 * The delete removes that single id.
 *
 * A caller that already has a transaction keeps this write on it.
 *
 * @param req - Payload request the read and delete run on
 * @param input.profileId - Profile the review must belong to
 * @param input.reviewId - Review row to remove
 * @returns The deleted review, or null when no owned row matched
 * @throws {APIError} When an id is not a positive integer
 */
export async function deleteProfileReview(
  req: PayloadRequest,
  input: DeleteProfileReviewInput,
): Promise<null | Review> {
  const { profileId, reviewId } = input

  assertPositiveId(profileId, 'profileId is required')
  assertPositiveId(reviewId, 'Review id is required')

  return runInPayloadTransaction(req, async () => {
    const existing = await req.payload.find({
      collection: 'reviews',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
      where: {
        and: [{ id: { equals: reviewId } }, { profile: { equals: profileId } }],
      },
    })
    const review = existing.docs[0]

    if (!review) {
      return null
    }

    return req.payload.delete({
      collection: 'reviews',
      depth: 0,
      id: review.id,
      overrideAccess: true,
      req,
    })
  })
}

/**
 * Rejects an id that cannot be a Payload row.
 *
 * @param value - Candidate id
 * @param message - Error shown when the id is missing or not a positive integer
 * @throws {APIError} When `value` is not a positive integer
 */
function assertPositiveId(value: number, message: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new APIError(message, 400)
  }
}
