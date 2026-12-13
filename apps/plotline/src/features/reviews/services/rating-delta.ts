import { formatSignedStarDelta, roundStarsToTenth, starsFromStoredRating } from './rating-score'

export type RatingDelta = {
  /** `+0.5`, `-0.7`, or `±0.0` when the rounded scores match. */
  label: string
  /** User stars minus community stars, already rounded to one decimal. */
  stars: number
}

/**
 * Whether a title has a community score to compare against.
 *
 * Missing and non-finite averages are skipped. Zero is a real score.
 *
 * @param voteAverage - Stored `media.voteAverage`, on the same 0–10 scale as a rating
 * @returns `true` when the title can be compared to the crowd
 */
export function hasCommunityScore(voteAverage: null | number | undefined): voteAverage is number {
  return voteAverage != null && Number.isFinite(voteAverage)
}

/**
 * Per-title gap between your stars and the community stars.
 *
 * Community stars are `voteAverage / 2`. Both sides are rounded to the tenth
 * the UI shows, then subtracted, so the label matches the two displayed scores.
 * Titles with no `voteAverage` are skipped.
 *
 * @param storedRating - Your stored 0.5–10 score
 * @param voteAverage - Community score on that scale, or missing
 * @returns The signed one-decimal delta, or `null` when there is nothing to compare
 */
export function ratingDelta(
  storedRating: number,
  voteAverage: null | number | undefined,
): null | RatingDelta {
  if (!hasCommunityScore(voteAverage)) {
    return null
  }

  const userStars = roundStarsToTenth(starsFromStoredRating(storedRating))
  const communityStars = roundStarsToTenth(starsFromStoredRating(voteAverage))
  const stars = roundStarsToTenth(userStars - communityStars)

  return {
    label: formatSignedStarDelta(stars),
    stars,
  }
}
