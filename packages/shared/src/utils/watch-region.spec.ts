import { describe, expect, it } from 'vitest'

import { normalizeWatchRegion } from './watch-region'

describe('normalizeWatchRegion', () => {
  it('folds the UK alias to the ISO code TMDB uses', () => {
    expect(normalizeWatchRegion('UK')).toBe('GB')
    expect(normalizeWatchRegion(' uk ')).toBe('GB')
    expect(normalizeWatchRegion('gb')).toBe('GB')
  })

  it('uppercases any other region of at least two characters', () => {
    expect(normalizeWatchRegion('us')).toBe('US')
    expect(normalizeWatchRegion('usa')).toBe('USA')
  })

  it('falls back to US when the region is missing or shorter than two characters', () => {
    expect(normalizeWatchRegion(undefined)).toBe('US')
    expect(normalizeWatchRegion(null)).toBe('US')
    expect(normalizeWatchRegion('')).toBe('US')
    expect(normalizeWatchRegion('   ')).toBe('US')
    expect(normalizeWatchRegion('u')).toBe('US')
  })
})
