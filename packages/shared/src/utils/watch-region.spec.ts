import { describe, expect, it } from 'vitest'

import { normalizeWatchRegion } from './watch-region'

describe('normalizeWatchRegion', () => {
  it('folds the UK alias to the ISO code TMDB uses', () => {
    expect(normalizeWatchRegion('UK')).toBe('GB')
    expect(normalizeWatchRegion(' uk ')).toBe('GB')
    expect(normalizeWatchRegion('gb')).toBe('GB')
  })

  it('folds the USA alias to the ISO code TMDB uses', () => {
    expect(normalizeWatchRegion('us')).toBe('US')
    expect(normalizeWatchRegion('usa')).toBe('US')
    expect(normalizeWatchRegion(' USA ')).toBe('US')
  })

  it('falls back to US when the region is missing or not a two-letter code', () => {
    expect(normalizeWatchRegion(undefined)).toBe('US')
    expect(normalizeWatchRegion(null)).toBe('US')
    expect(normalizeWatchRegion('')).toBe('US')
    expect(normalizeWatchRegion('   ')).toBe('US')
    expect(normalizeWatchRegion('u')).toBe('US')
    expect(normalizeWatchRegion('france')).toBe('US')
    expect(normalizeWatchRegion('United States')).toBe('US')
  })
})
