import { describe, expect, it } from 'vitest'

import { ratingDelta } from '../rating-delta'

describe('ratingDelta', () => {
  it('skips a title with no community score', () => {
    expect(ratingDelta(8, null)).toBeNull()
    expect(ratingDelta(8, undefined)).toBeNull()
    expect(ratingDelta(8, Number.NaN)).toBeNull()
  })

  it('subtracts community stars and signs the one-decimal gap', () => {
    expect(ratingDelta(9, 8)).toEqual({ label: '+0.5', stars: 0.5 })
    expect(ratingDelta(7, 8.4)).toEqual({ label: '-0.7', stars: -0.7 })
  })

  it('uses ±0.0 when the one-decimal scores are equal', () => {
    expect(ratingDelta(8, 8)).toEqual({ label: '±0.0', stars: 0 })
    expect(ratingDelta(8, 8.04)).toEqual({ label: '±0.0', stars: 0 })
  })

  it('keeps a community score of zero', () => {
    expect(ratingDelta(8, 0)).toEqual({ label: '+4.0', stars: 4 })
  })
})
