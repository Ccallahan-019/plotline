import {
  formatStarsOutOfFive,
  starsFromStoredRating,
  storedRatingFromStars,
} from '@/features/reviews/services/rating-score'

/** Left half is the half step; right half is the whole star. */
export type StarHalf = 'left' | 'right'

/** Five stars, each split into a left and right half. */
export const INLINE_RATING_STAR_COUNT = 5

/** Lowest stored score the control can set. Half a star. */
const MIN_HALF_STAR_STORED = storedRatingFromStars(0.5)

/** Highest stored score the control can set. Five stars. */
const MAX_HALF_STAR_STORED = storedRatingFromStars(INLINE_RATING_STAR_COUNT)

/** Stars added to the zero-based index for each half. */
const STARS_AT_HALF = {
  left: 0.5,
  right: 1,
} as const satisfies Record<StarHalf, number>

const CLEAR_KEYS = new Set(['Backspace', 'Delete'])
const DECREASE_KEYS = new Set(['ArrowDown', 'ArrowLeft'])
const INCREASE_KEYS = new Set(['ArrowRight', 'ArrowUp'])

/**
 * CSS width of the filled part of one star.
 *
 * @param starIndex - Zero-based star, from 0 through 4
 * @param stars - Stars out of 5 to paint, including a hover preview
 * @returns A percentage width from `0%` through `100%`
 */
export function starFillWidth(starIndex: number, stars: number): string {
  const amount = Math.min(1, Math.max(0, stars - starIndex))

  return `${amount * 100}%`
}

/**
 * Stars out of 5 to paint for a stored score.
 *
 * An empty or non-finite score paints nothing, so the control can show its empty state.
 *
 * @param storedRating - Stored score, or null when empty
 * @returns Stars out of 5, or 0 when there is nothing to paint
 */
export function starsShownForStoredRating(storedRating: null | number): number {
  if (storedRating == null || !Number.isFinite(storedRating)) {
    return 0
  }

  return starsFromStoredRating(storedRating)
}

/**
 * Stored score after a half-star click.
 *
 * Clicking the current score clears the rating.
 *
 * @param current - Stored score, or null when empty
 * @param starIndex - Zero-based star, from 0 through 4
 * @param half - Which side of that star was hit
 * @returns The next stored score, or null when the click clears it
 */
export function storedRatingAfterHalfStarHit(
  current: null | number,
  starIndex: number,
  half: StarHalf,
): null | number {
  const next = storedRatingFromStarHalf(starIndex, half)

  return next === current ? null : next
}

/**
 * Stored score after a rating key.
 *
 * Arrow keys move one half star. Home and End jump to half a star and five stars.
 * Backspace and Delete clear. Moving below half a star clears too.
 *
 * @param current - Stored score, or null when empty
 * @param key - `KeyboardEvent.key`
 * @returns The next stored score, null when the key clears it, or undefined when the key is not
 * a rating key
 */
export function storedRatingAfterKey(
  current: null | number,
  key: string,
): null | number | undefined {
  if (CLEAR_KEYS.has(key)) {
    return null
  }

  if (key === 'End') {
    return MAX_HALF_STAR_STORED
  }

  if (key === 'Home') {
    return MIN_HALF_STAR_STORED
  }

  if (INCREASE_KEYS.has(key)) {
    return increasedStoredRating(current)
  }

  if (DECREASE_KEYS.has(key)) {
    return decreasedStoredRating(current)
  }

  return undefined
}

/**
 * Stored score for one half of a star.
 *
 * The left half is the half step (0.5, 1.5, …) and the right half is the whole star.
 *
 * @param starIndex - Zero-based star, from 0 through 4
 * @param half - Which side of that star was hit
 * @returns The score persisted on a review (`stars * 2`)
 */
export function storedRatingFromStarHalf(starIndex: number, half: StarHalf): number {
  return storedRatingFromStars(starIndex + STARS_AT_HALF[half])
}

/**
 * Accessible value text for the rating control.
 *
 * @param storedRating - Stored score, or null when empty
 * @returns `Not rated`, or one decimal out of 5 such as `4.5 out of 5 stars`
 */
export function storedRatingValueText(storedRating: null | number): string {
  if (storedRating == null || !Number.isFinite(storedRating)) {
    return 'Not rated'
  }

  return `${formatStarsOutOfFive(starsFromStoredRating(storedRating))} out of 5 stars`
}

// Next half-star step below `current`. Null when that would pass the lowest half star.
function decreasedStoredRating(current: null | number): null | number {
  if (current == null || !Number.isFinite(current)) {
    return null
  }

  const next = Math.ceil(current) - 1

  if (next < MIN_HALF_STAR_STORED) {
    return null
  }

  return Math.min(MAX_HALF_STAR_STORED, next)
}

// Next half-star step above `current`, capped at five stars. An empty score starts at half a star.
function increasedStoredRating(current: null | number): number {
  if (current == null || !Number.isFinite(current)) {
    return MIN_HALF_STAR_STORED
  }

  const next = Math.floor(current) + 1

  return Math.min(MAX_HALF_STAR_STORED, Math.max(MIN_HALF_STAR_STORED, next))
}
