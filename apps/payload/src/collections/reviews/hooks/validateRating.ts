import { APIError, type CollectionBeforeValidateHook } from 'payload'

/**
 * Rejects a stored score outside 0.5–10 or off a half step.
 *
 * Profile review writes call this before opening a transaction. The reviews
 * `beforeValidate` hook calls it again on create and update.
 *
 * @param rating - Candidate stored score
 * @throws {APIError} When `rating` is not a half step from 0.5 through 10
 */
export function assertReviewRating(rating: number): void {
  if (!isHalfStepRating(rating)) {
    throw new APIError('Rating must be between 0.5 and 10 in 0.5 increments', 400)
  }
}

function isHalfStepRating(value: number): boolean {
  if (value < 0.5 || value > 10) {
    return false
  }

  return Number.isInteger(value * 2)
}

export const validateRating: CollectionBeforeValidateHook = ({ data }) => {
  if (typeof data?.rating === 'number') {
    assertReviewRating(data.rating)
  }

  return data
}
