import { describe, expect, it } from 'vitest'

import { formatRangeBadgeLabel } from '../format-range-badge-label'

describe('formatRangeBadgeLabel', () => {
  it('describes only the bounds that are set', () => {
    expect(formatRangeBadgeLabel({})).toBeNull()
    expect(formatRangeBadgeLabel({ min: '2000' })).toBe('2000 and above')
    expect(formatRangeBadgeLabel({ max: 'PG-13' })).toBe('Up to PG-13')
    expect(formatRangeBadgeLabel({ max: '2010', min: '1990' })).toBe('1990–2010')
    expect(formatRangeBadgeLabel({ max: '2000', min: '2000' })).toBe('2000')
  })
})
