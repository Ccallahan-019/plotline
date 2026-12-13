/** Message shared by the list filter and the review write routes. */
export const STORED_RATING_ERROR = 'Rating must be between 0.5 and 10 in 0.5 increments'

/**
 * True when a stored score is a half step from 0.5 through 10.
 *
 * Profile review writes and the ratings list use the same rule as Payload
 * `validateRating`.
 *
 * @param rating - Candidate stored score
 * @returns Whether the score can be saved and filtered on
 */
export function isStoredRating(rating: number): boolean {
  if (!Number.isFinite(rating) || rating < 0.5 || rating > 10) {
    return false
  }

  return Number.isInteger(rating * 2)
}
