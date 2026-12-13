/**
 * Signed one-decimal star gap, such as `+0.5`, `-0.7`, or `±0.0` when equal.
 *
 * @param deltaStars - User stars minus community stars
 * @returns The display delta
 */
export function formatSignedStarDelta(deltaStars: number): string {
  const rounded = roundStarsToTenth(deltaStars)

  if (rounded === 0) {
    return '±0.0'
  }

  if (rounded > 0) {
    return `+${formatStarsOutOfFive(rounded)}`
  }

  return formatStarsOutOfFive(rounded)
}

/**
 * One decimal out of 5, such as `4.5` or `4.0`.
 *
 * @param stars - Stars out of 5
 * @returns The display score, rounded to one decimal
 */
export function formatStarsOutOfFive(stars: number): string {
  return roundStarsToTenth(stars).toFixed(1)
}

/**
 * Stars rounded to one decimal, half away from zero.
 *
 * Display, per-title deltas, and summary means share this so two scores that
 * show the same tenth still compare as equal.
 *
 * @param stars - A star value out of 5
 * @returns The value rounded to one decimal
 */
export function roundStarsToTenth(stars: number): number {
  const sign = stars < 0 ? -1 : 1
  const rounded = Math.round(Math.abs(stars) * 10)

  return (sign * rounded) / 10
}

/**
 * Stars out of 5 for a stored 0.5–10 score.
 *
 * Review ratings and `media.voteAverage` share this scale.
 *
 * @param storedRating - A score from 0.5 through 10
 * @returns The same score in stars (`storedRating / 2`)
 */
export function starsFromStoredRating(storedRating: number): number {
  return storedRating / 2
}

/**
 * Stored 0.5–10 score for a star value.
 *
 * @param stars - Stars out of 5
 * @returns The score persisted on a review (`stars * 2`)
 */
export function storedRatingFromStars(stars: number): number {
  return stars * 2
}
