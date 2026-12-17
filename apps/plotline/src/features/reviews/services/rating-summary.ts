import type { MediaType } from '@plotline/shared/constants'

import { hasCommunityScore, ratingDelta, type RatingDelta } from './rating-delta'
import { formatSignedStarDelta, roundStarsToTenth, starsFromStoredRating } from './rating-score'

export type RatingSummary = {
  /** Mean community stars for titles that have `voteAverage`. `null` when none do. */
  communityMean: null | number
  count: number
  /** `You've rated above the crowd on average`, `You've rated below the crowd on average`, or `You're in line with the crowd`. */
  crowdCopy: null | string
  filmCount: number
  /**
   * Mean of the per-title deltas for titles that have `voteAverage`.
   * `null` when no title has a community score.
   */
  meanDelta: null | RatingDelta
  privateCount: number
  tvCount: number
  /** Mean of your stars across every row. `null` when `count` is 0. */
  yourMean: null | number
}

/**
 * The fields the lifetime summary reads. Callers pass the population they want
 * counted; this helper does not apply search, type, or rating filters.
 */
export type RatingSummaryReview = {
  mediaType: MediaType
  rating: number
  visibility: ReviewVisibility
  voteAverage?: null | number
}

/** Composer visibilities stored on a review. `unlisted` is not a review option. */
export type ReviewVisibility = 'friends' | 'private' | 'public'

const CROWD_COPY = {
  above: "You've rated above the crowd on average",
  below: "You've rated below the crowd on average",
  inline: "You're in line with the crowd",
} as const

type CrowdStanding = keyof typeof CROWD_COPY

/** Which summary counter a media type increments. A new type fails the build until it is mapped. */
const SUMMARY_COUNT_FIELD = {
  movie: 'filmCount',
  tv: 'tvCount',
} as const satisfies Record<MediaType, 'filmCount' | 'tvCount'>

type RatingTotals = {
  communityStarSum: number
  communityTitleCount: number
  deltaStarSum: number
  deltaTitleCount: number
  filmCount: number
  privateCount: number
  starSum: number
  tvCount: number
}

const EMPTY_RATING_TOTALS: RatingTotals = {
  communityStarSum: 0,
  communityTitleCount: 0,
  deltaStarSum: 0,
  deltaTitleCount: 0,
  filmCount: 0,
  privateCount: 0,
  starSum: 0,
  tvCount: 0,
}

/**
 * Lifetime ratings summary for the reviews it is given.
 *
 * Counts include every row. `yourMean` averages your stars across those rows.
 * `communityMean` averages community stars only for titles that have a
 * `voteAverage`. `meanDelta` averages the per-title deltas on that same subset,
 * so a title with no community score does not move the crowd comparison.
 * Crowd copy follows the sign of that rounded mean.
 *
 * @param reviews - Rated titles to summarize. List filters stay with the caller
 * @returns Counts, one-decimal means, the signed mean delta, and crowd copy
 */
export function ratingSummary(reviews: readonly RatingSummaryReview[]): RatingSummary {
  const totals = reviews.reduce(addReview, EMPTY_RATING_TOTALS)
  const meanDeltaStars = meanStars(totals.deltaStarSum, totals.deltaTitleCount)

  return {
    communityMean: meanStars(totals.communityStarSum, totals.communityTitleCount),
    count: reviews.length,
    crowdCopy: meanDeltaStars == null ? null : CROWD_COPY[crowdStanding(meanDeltaStars)],
    filmCount: totals.filmCount,
    meanDelta:
      meanDeltaStars == null
        ? null
        : {
            label: formatSignedStarDelta(meanDeltaStars),
            stars: meanDeltaStars,
          },
    privateCount: totals.privateCount,
    tvCount: totals.tvCount,
    yourMean: meanStars(totals.starSum, reviews.length),
  }
}

// Returns the tally with this review's counts and sums included.
function addReview(totals: RatingTotals, review: RatingSummaryReview): RatingTotals {
  const { mediaType, rating, visibility, voteAverage } = review
  const countField = SUMMARY_COUNT_FIELD[mediaType]
  const withTitle: RatingTotals = {
    ...totals,
    [countField]: totals[countField] + 1,
    privateCount: totals.privateCount + (visibility === 'private' ? 1 : 0),
    starSum: totals.starSum + starsFromStoredRating(rating),
  }

  if (!hasCommunityScore(voteAverage)) {
    return withTitle
  }

  const delta = ratingDelta(rating, voteAverage)

  if (delta == null) {
    return withTitle
  }

  return {
    ...withTitle,
    communityStarSum: withTitle.communityStarSum + starsFromStoredRating(voteAverage),
    communityTitleCount: withTitle.communityTitleCount + 1,
    deltaStarSum: withTitle.deltaStarSum + delta.stars,
    deltaTitleCount: withTitle.deltaTitleCount + 1,
  }
}

// Above, below, or in line, from a delta that is already rounded to one decimal.
function crowdStanding(deltaStars: number): CrowdStanding {
  if (deltaStars > 0) {
    return 'above'
  }

  if (deltaStars < 0) {
    return 'below'
  }

  return 'inline'
}

// One-decimal mean, or `null` when there is nothing to average.
function meanStars(sum: number, count: number): null | number {
  if (count === 0) {
    return null
  }

  return roundStarsToTenth(sum / count)
}
