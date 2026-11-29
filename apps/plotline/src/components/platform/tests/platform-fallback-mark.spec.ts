import { STREAMING_PLATFORMS } from '@plotline/shared/constants'
import { describe, expect, it } from 'vitest'

import { platformFallbackMark } from '../platform-fallback-mark'

const LOGO_PLATFORMS = ['amazon', 'apple_tv', 'disney_plus', 'hulu', 'max', 'netflix'] as const

describe('platformFallbackMark', () => {
  it('gives every streaming service a distinct mark', () => {
    const marks = LOGO_PLATFORMS.map((platform) => platformFallbackMark(platform))

    expect(marks).toEqual(['PV', 'TV+', 'D+', 'H', 'Max', 'N'])
    expect(new Set(marks).size).toBe(LOGO_PLATFORMS.length)
  })

  it('has a mark for every platform', () => {
    expect(STREAMING_PLATFORMS.map((platform) => platformFallbackMark(platform))).not.toContain('')
  })
})
