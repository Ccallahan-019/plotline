import { describe, expect, it } from 'vitest'

import {
  formatWatchedDate,
  monthAxisLetter,
  sparklinePoints,
  titlesPerMonthBars,
  titlesPerMonthMinPointSize,
} from './format-dashboard'

const TIME_ZONE = 'America/New_York'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

describe('formatWatchedDate', () => {
  const now = new Date('2026-10-14T18:00:00.000Z')

  it('uses today and yesterday for the two most recent days', () => {
    expect(formatWatchedDate('2026-10-14T12:00:00.000Z', TIME_ZONE, now)).toBe('Today')
    expect(formatWatchedDate('2026-10-13T12:00:00.000Z', TIME_ZONE, now)).toBe('Yesterday')
  })

  it('uses the month and day in the current year', () => {
    expect(formatWatchedDate('2026-10-04T12:00:00.000Z', TIME_ZONE, now)).toBe('Oct 4')
  })

  it('includes the year outside the current year', () => {
    expect(formatWatchedDate('2025-10-12T15:00:00.000Z', TIME_ZONE, now)).toBe('Oct 12, 2025')
  })

  it('uses the request timezone when a UTC instant is still the previous evening', () => {
    expect(
      formatWatchedDate(
        '2026-10-14T02:00:00.000Z',
        TIME_ZONE,
        new Date('2026-10-14T15:00:00.000Z'),
      ),
    ).toBe('Yesterday')
  })

  it('includes the prior year when that evening is not yesterday', () => {
    expect(
      formatWatchedDate(
        '2026-01-01T04:00:00.000Z',
        TIME_ZONE,
        new Date('2026-01-02T15:00:00.000Z'),
      ),
    ).toBe('Dec 31, 2025')
  })

  it('returns null when the timestamp cannot be read', () => {
    expect(formatWatchedDate('not-a-date', TIME_ZONE, now)).toBeNull()
  })
})

describe('monthAxisLetter', () => {
  it('uses the first letter of each month name', () => {
    expect(MONTHS.map((month) => monthAxisLetter(month))).toEqual([
      'J',
      'F',
      'M',
      'A',
      'M',
      'J',
      'J',
      'A',
      'S',
      'O',
      'N',
      'D',
    ])
  })

  it('returns an empty string for a missing name', () => {
    expect(monthAxisLetter(null)).toBe('')
  })
})

describe('titlesPerMonthBars', () => {
  const counts = [1, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 2]

  it('gives the highlighted month a stronger fill and the full month name', () => {
    const bars = titlesPerMonthBars(counts, 2)
    const march = bars[2]
    const january = bars[0]

    expect(bars).toHaveLength(12)
    expect(march).toMatchObject({ count: 4, month: 'March' })
    expect(january).toMatchObject({ count: 1, month: 'January' })
    expect(march?.fill).not.toBe(january?.fill)
    expect(bars.filter((bar) => bar.fill === march?.fill)).toHaveLength(1)
  })

  it('uses the stronger fill for every month when no month is highlighted', () => {
    const highlighted = titlesPerMonthBars(counts, 2)
    const plain = titlesPerMonthBars(counts, null)

    expect(new Set(plain.map((bar) => bar.fill))).toEqual(new Set([highlighted[2]?.fill]))
    expect(plain[11]).toMatchObject({ count: 2, month: 'December' })
  })
})

describe('titlesPerMonthMinPointSize', () => {
  it('gives an empty month a visible stub', () => {
    expect(titlesPerMonthMinPointSize(0)).toBe(3)
    expect(titlesPerMonthMinPointSize(null)).toBe(3)
    expect(titlesPerMonthMinPointSize(undefined)).toBe(3)
  })

  it('lets a positive count use its scaled height', () => {
    expect(titlesPerMonthMinPointSize(1)).toBe(0)
    expect(titlesPerMonthMinPointSize(12)).toBe(0)
  })
})

describe('sparklinePoints', () => {
  it('keeps series order as indexed points', () => {
    expect(sparklinePoints([2, 0, 5.5])).toEqual([
      { index: 0, value: 2 },
      { index: 1, value: 0 },
      { index: 2, value: 5.5 },
    ])
  })
})
