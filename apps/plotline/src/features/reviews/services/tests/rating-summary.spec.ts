import { describe, expect, it } from 'vitest'

import { ratingSummary, type RatingSummaryReview } from '../rating-summary'

function ratedTitle(overrides: Partial<RatingSummaryReview> = {}): RatingSummaryReview {
  return {
    mediaType: 'movie',
    rating: 8,
    visibility: 'public',
    voteAverage: 8,
    ...overrides,
  }
}

describe('ratingSummary', () => {
  it('returns empty counts and no means when nothing is rated', () => {
    expect(ratingSummary([])).toEqual({
      communityMean: null,
      count: 0,
      crowdCopy: null,
      filmCount: 0,
      meanDelta: null,
      privateCount: 0,
      tvCount: 0,
      yourMean: null,
    })
  })

  it('counts films, series, and private rows without treating friends as private', () => {
    const summary = ratingSummary([
      ratedTitle({ rating: 10, visibility: 'private', voteAverage: 8 }),
      ratedTitle({ mediaType: 'tv', rating: 2, visibility: 'friends', voteAverage: null }),
      ratedTitle({ rating: 8, visibility: 'public', voteAverage: 8 }),
    ])

    expect(summary.count).toBe(3)
    expect(summary.filmCount).toBe(2)
    expect(summary.tvCount).toBe(1)
    expect(summary.privateCount).toBe(1)
    expect(summary.filmCount + summary.tvCount).toBe(summary.count)
  })

  it('averages your stars across every title and the crowd only where a vote average exists', () => {
    const summary = ratingSummary([
      ratedTitle({ rating: 10, visibility: 'private', voteAverage: 8 }),
      ratedTitle({ mediaType: 'tv', rating: 2, visibility: 'friends', voteAverage: null }),
      ratedTitle({ rating: 8, visibility: 'public', voteAverage: 8 }),
    ])

    expect(summary.yourMean).toBe(3.3)
    expect(summary.communityMean).toBe(4)
    expect(summary.meanDelta).toEqual({ label: '+0.5', stars: 0.5 })
    expect(summary.crowdCopy).toBe("You've rated above the crowd on average")
  })

  it('leaves the crowd empty when no title has a vote average', () => {
    const summary = ratingSummary([
      ratedTitle({ rating: 9, voteAverage: null }),
      ratedTitle({ rating: 7, voteAverage: undefined }),
    ])

    expect(summary.yourMean).toBe(4)
    expect(summary.communityMean).toBeNull()
    expect(summary.meanDelta).toBeNull()
    expect(summary.crowdCopy).toBeNull()
  })

  it('says you are above, below, or in line with the crowd from the rounded mean delta', () => {
    expect(ratingSummary([ratedTitle({ rating: 10, voteAverage: 8 })]).crowdCopy).toBe(
      "You've rated above the crowd on average",
    )
    expect(ratingSummary([ratedTitle({ rating: 6, voteAverage: 8 })]).crowdCopy).toBe(
      "You've rated below the crowd on average",
    )
    expect(ratingSummary([ratedTitle({ rating: 8, voteAverage: 8 })]).meanDelta).toEqual({
      label: '±0.0',
      stars: 0,
    })
    expect(ratingSummary([ratedTitle({ rating: 8, voteAverage: 8 })]).crowdCopy).toBe(
      "You're in line with the crowd",
    )
  })

  it('treats a mean delta that rounds to zero as in line with the crowd', () => {
    const summary = ratingSummary([ratedTitle({ voteAverage: 7.8 }), ratedTitle(), ratedTitle()])

    expect(summary.yourMean).toBe(4)
    expect(summary.communityMean).toBe(4)
    expect(summary.meanDelta).toEqual({ label: '±0.0', stars: 0 })
    expect(summary.crowdCopy).toBe("You're in line with the crowd")
  })

  it('rounds a repeating mean to one decimal', () => {
    const summary = ratingSummary([
      ratedTitle({ rating: 9, voteAverage: 8 }),
      ratedTitle({ rating: 8, voteAverage: 8 }),
      ratedTitle({ rating: 6, voteAverage: 8 }),
    ])

    expect(summary.yourMean).toBe(3.8)
    expect(summary.communityMean).toBe(4)
    expect(summary.meanDelta).toEqual({ label: '-0.2', stars: -0.2 })
    expect(summary.crowdCopy).toBe("You've rated below the crowd on average")
  })

  it('does not keep counts from an earlier summary', () => {
    ratingSummary([ratedTitle({ visibility: 'private' })])

    expect(ratingSummary([])).toMatchObject({
      count: 0,
      filmCount: 0,
      privateCount: 0,
      yourMean: null,
    })
  })
})
