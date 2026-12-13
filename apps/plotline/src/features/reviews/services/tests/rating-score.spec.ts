import { describe, expect, it } from 'vitest'

import {
  formatSignedStarDelta,
  formatStarsOutOfFive,
  roundStarsToTenth,
  starsFromStoredRating,
  storedRatingFromStars,
} from '../rating-score'

describe('storedRatingFromStars', () => {
  it('stores a star value as twice the stars', () => {
    expect(storedRatingFromStars(0.5)).toBe(1)
    expect(storedRatingFromStars(4.5)).toBe(9)
    expect(storedRatingFromStars(5)).toBe(10)
  })
})

describe('starsFromStoredRating', () => {
  it('converts a stored score back to stars out of 5', () => {
    expect(starsFromStoredRating(1)).toBe(0.5)
    expect(starsFromStoredRating(9)).toBe(4.5)
    expect(starsFromStoredRating(10)).toBe(5)
    expect(starsFromStoredRating(storedRatingFromStars(4.5))).toBe(4.5)
  })

  it('uses the same scale for a community vote average', () => {
    expect(starsFromStoredRating(7.8)).toBe(3.9)
    expect(starsFromStoredRating(0.5)).toBe(0.25)
  })
})

describe('formatStarsOutOfFive', () => {
  it('shows one decimal out of 5', () => {
    expect(formatStarsOutOfFive(starsFromStoredRating(9))).toBe('4.5')
    expect(formatStarsOutOfFive(4)).toBe('4.0')
    expect(formatStarsOutOfFive(5)).toBe('5.0')
  })

  it('rounds a quarter star to one decimal', () => {
    expect(formatStarsOutOfFive(0.25)).toBe('0.3')
    expect(formatStarsOutOfFive(1.25)).toBe('1.3')
  })
})

describe('roundStarsToTenth', () => {
  it('rounds half away from zero', () => {
    expect(roundStarsToTenth(1.25)).toBe(1.3)
    expect(roundStarsToTenth(-1.25)).toBe(-1.3)
    expect(roundStarsToTenth(4.5 - 3.9)).toBe(0.6)
  })
})

describe('formatSignedStarDelta', () => {
  it('signs a positive or negative tenth and uses ±0.0 when the rounded gap is zero', () => {
    expect(formatSignedStarDelta(0.5)).toBe('+0.5')
    expect(formatSignedStarDelta(-0.7)).toBe('-0.7')
    expect(formatSignedStarDelta(0)).toBe('±0.0')
    expect(formatSignedStarDelta(0.04)).toBe('±0.0')
    expect(formatSignedStarDelta(-0.04)).toBe('±0.0')
    expect(formatSignedStarDelta(0.05)).toBe('+0.1')
    expect(formatSignedStarDelta(-0.05)).toBe('-0.1')
  })
})
