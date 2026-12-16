import { describe, expect, it } from 'vitest'

import { isStoredRating } from '@/features/reviews/services/stored-rating'

import {
  starFillWidth,
  type StarHalf,
  starsShownForStoredRating,
  storedRatingAfterHalfStarHit,
  storedRatingAfterKey,
  storedRatingFromStarHalf,
  storedRatingValueText,
} from '../inline-rating-value'

const STAR_HALVES = ['left', 'right'] as const satisfies readonly StarHalf[]

describe('storedRatingFromStarHalf', () => {
  it('maps each star half onto a stored half step from 1 through 10', () => {
    const scores = [0, 1, 2, 3, 4].flatMap((starIndex) =>
      STAR_HALVES.map((half) => storedRatingFromStarHalf(starIndex, half)),
    )

    expect(scores).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(scores.every((score) => isStoredRating(score))).toBe(true)
  })
})

describe('storedRatingAfterHalfStarHit', () => {
  it('sets, changes, and clears a half-star score', () => {
    expect(storedRatingAfterHalfStarHit(null, 1, 'right')).toBe(4)
    expect(storedRatingAfterHalfStarHit(4, 3, 'left')).toBe(7)
    expect(storedRatingAfterHalfStarHit(7, 3, 'left')).toBeNull()
  })

  it('clears only the half that is already selected', () => {
    expect(storedRatingAfterHalfStarHit(1, 0, 'left')).toBeNull()
    expect(storedRatingAfterHalfStarHit(1, 0, 'right')).toBe(2)
    expect(storedRatingAfterHalfStarHit(10, 4, 'right')).toBeNull()
    expect(storedRatingAfterHalfStarHit(10, 4, 'left')).toBe(9)
  })
})

describe('storedRatingAfterKey', () => {
  it('steps from empty to five stars and back to empty by half a star', () => {
    let current: null | number = null
    const raised: Array<null | number> = []

    for (let step = 0; step < 10; step += 1) {
      const next = storedRatingAfterKey(current, 'ArrowRight')
      current = next ?? null
      raised.push(current)
    }

    expect(raised).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(storedRatingAfterKey(10, 'ArrowUp')).toBe(10)

    const lowered: Array<null | number> = []

    for (let step = 0; step < 10; step += 1) {
      const next = storedRatingAfterKey(current, 'ArrowLeft')
      current = next ?? null
      lowered.push(current)
    }

    expect(lowered).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1, null])
    expect(storedRatingAfterKey(null, 'ArrowDown')).toBeNull()
  })

  it('jumps to the ends and clears from the keyboard', () => {
    expect(storedRatingAfterKey(null, 'Home')).toBe(1)
    expect(storedRatingAfterKey(4, 'Home')).toBe(1)
    expect(storedRatingAfterKey(null, 'End')).toBe(10)
    expect(storedRatingAfterKey(4, 'End')).toBe(10)
    expect(storedRatingAfterKey(9, 'Delete')).toBeNull()
    expect(storedRatingAfterKey(9, 'Backspace')).toBeNull()
    expect(storedRatingAfterKey(1, 'ArrowDown')).toBeNull()
  })

  it('moves an off-grid score onto the next half star', () => {
    expect(storedRatingAfterKey(0.5, 'ArrowRight')).toBe(1)
    expect(storedRatingAfterKey(0.5, 'ArrowLeft')).toBeNull()
    expect(storedRatingAfterKey(9.2, 'ArrowRight')).toBe(10)
    expect(storedRatingAfterKey(Number.NaN, 'ArrowUp')).toBe(1)
    expect(storedRatingAfterKey(Number.POSITIVE_INFINITY, 'ArrowDown')).toBeNull()
  })

  it('leaves unrelated keys alone', () => {
    expect(storedRatingAfterKey(4, 'Tab')).toBeUndefined()
    expect(storedRatingAfterKey(4, 'Enter')).toBeUndefined()
    expect(storedRatingAfterKey(null, ' ')).toBeUndefined()
  })
})

describe('starFillWidth', () => {
  it('clips each star to the painted score', () => {
    expect(starFillWidth(0, 0)).toBe('0%')
    expect(starFillWidth(0, 0.5)).toBe('50%')
    expect(starFillWidth(0, 4.5)).toBe('100%')
    expect(starFillWidth(3, 4.5)).toBe('100%')
    expect(starFillWidth(4, 4.5)).toBe('50%')
    expect(starFillWidth(4, 5)).toBe('100%')
  })
})

describe('starsShownForStoredRating', () => {
  it('converts a stored score to stars and paints nothing when empty', () => {
    expect(starsShownForStoredRating(null)).toBe(0)
    expect(starsShownForStoredRating(Number.NaN)).toBe(0)
    expect(starsShownForStoredRating(1)).toBe(0.5)
    expect(starsShownForStoredRating(9)).toBe(4.5)
    expect(starsShownForStoredRating(10)).toBe(5)
  })
})

describe('storedRatingValueText', () => {
  it('announces an empty rating and one decimal out of 5', () => {
    expect(storedRatingValueText(null)).toBe('Not rated')
    expect(storedRatingValueText(Number.NaN)).toBe('Not rated')
    expect(storedRatingValueText(1)).toBe('0.5 out of 5 stars')
    expect(storedRatingValueText(9)).toBe('4.5 out of 5 stars')
    expect(storedRatingValueText(10)).toBe('5.0 out of 5 stars')
  })
})
