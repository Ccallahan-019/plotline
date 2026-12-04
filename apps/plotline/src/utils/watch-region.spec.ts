import { describe, expect, it } from 'vitest'

import { parseWatchRegionOverride, resolveProfileWatchRegion } from './watch-region'

describe('resolveProfileWatchRegion', () => {
  it('folds the UK alias to the ISO code TMDB uses', () => {
    expect(resolveProfileWatchRegion('UK')).toBe('GB')
    expect(resolveProfileWatchRegion(' uk ')).toBe('GB')
    expect(resolveProfileWatchRegion('gb')).toBe('GB')
  })

  it('folds the USA alias to the ISO code TMDB uses', () => {
    expect(resolveProfileWatchRegion('usa')).toBe('US')
    expect(resolveProfileWatchRegion(' USA ')).toBe('US')
  })

  it('falls back to US when the region is missing or not a two-letter code', () => {
    expect(resolveProfileWatchRegion(undefined)).toBe('US')
    expect(resolveProfileWatchRegion(null)).toBe('US')
    expect(resolveProfileWatchRegion('')).toBe('US')
    expect(resolveProfileWatchRegion('u')).toBe('US')
    expect(resolveProfileWatchRegion('france')).toBe('US')
  })
})

describe('parseWatchRegionOverride', () => {
  it('accepts a two-letter code and folds UK to GB', () => {
    expect(parseWatchRegionOverride('uk')).toBe('GB')
    expect(parseWatchRegionOverride('GB')).toBe('GB')
  })

  it('rejects a value that is not two letters', () => {
    expect(parseWatchRegionOverride(null)).toBeUndefined()
    expect(parseWatchRegionOverride('')).toBeUndefined()
    expect(parseWatchRegionOverride('u')).toBeUndefined()
    expect(parseWatchRegionOverride('usa')).toBeUndefined()
  })
})
