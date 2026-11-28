import { describe, expect, it } from 'vitest'

import {
  isPosterRevealOpen,
  posterRevealBackdropUrl,
  posterRevealCanHover,
  posterRevealMotion,
  posterRevealSynopsis,
  shouldTogglePosterReveal,
} from '../poster-reveal'

describe('isPosterRevealOpen', () => {
  it('opens for hover, focus, or a tap toggle', () => {
    expect(isPosterRevealOpen({ isFocusWithin: false, isHovered: true, isToggled: false })).toBe(
      true,
    )
    expect(isPosterRevealOpen({ isFocusWithin: true, isHovered: false, isToggled: false })).toBe(
      true,
    )
    expect(isPosterRevealOpen({ isFocusWithin: false, isHovered: false, isToggled: true })).toBe(
      true,
    )
  })

  it('stays closed when none of those are set', () => {
    expect(isPosterRevealOpen({ isFocusWithin: false, isHovered: false, isToggled: false })).toBe(
      false,
    )
  })
})

describe('posterRevealBackdropUrl', () => {
  it('builds a w1280 backdrop URL', () => {
    expect(posterRevealBackdropUrl('/still.jpg')).toBe('https://image.tmdb.org/t/p/w1280/still.jpg')
  })

  it('drops a missing or blank path', () => {
    expect(posterRevealBackdropUrl(null)).toBeNull()
    expect(posterRevealBackdropUrl(undefined)).toBeNull()
    expect(posterRevealBackdropUrl('')).toBeNull()
    expect(posterRevealBackdropUrl('   ')).toBeNull()
  })

  it('trims a path before building the URL', () => {
    expect(posterRevealBackdropUrl('  /still.jpg  ')).toBe(
      'https://image.tmdb.org/t/p/w1280/still.jpg',
    )
  })
})

describe('posterRevealCanHover', () => {
  it('reads the hover media query', () => {
    const queries: string[] = []

    expect(
      posterRevealCanHover((query) => {
        queries.push(query)

        return true
      }),
    ).toBe(true)
    expect(queries).toEqual(['(hover: hover)'])
  })

  it('is false when the primary pointer cannot hover', () => {
    expect(posterRevealCanHover(() => false)).toBe(false)
  })
})

describe('posterRevealMotion', () => {
  it('snaps when reduced motion is requested', () => {
    expect(posterRevealMotion(true, true)).toEqual({
      fade: { duration: 0 },
      rise: { duration: 0 },
    })
  })

  it('snaps when the preference is still unknown', () => {
    expect(posterRevealMotion(true, null)).toEqual({
      fade: { duration: 0 },
      rise: { duration: 0 },
    })
  })

  it('fades and delays the rise while the reveal is open', () => {
    expect(posterRevealMotion(true, false)).toEqual({
      fade: { duration: 0.3, ease: 'easeOut' },
      rise: { delay: 0.075, duration: 0.3, ease: 'easeOut' },
    })
  })

  it('does not delay the rise while the reveal is closed', () => {
    expect(posterRevealMotion(false, false)).toEqual({
      fade: { duration: 0.3, ease: 'easeOut' },
      rise: { delay: 0, duration: 0.3, ease: 'easeOut' },
    })
  })
})

describe('posterRevealSynopsis', () => {
  it('trims the overview', () => {
    expect(posterRevealSynopsis('  A synopsis.  ')).toBe('A synopsis.')
  })

  it('drops a missing or blank overview', () => {
    expect(posterRevealSynopsis(null)).toBeNull()
    expect(posterRevealSynopsis(undefined)).toBeNull()
    expect(posterRevealSynopsis('')).toBeNull()
    expect(posterRevealSynopsis('   ')).toBeNull()
  })
})

describe('shouldTogglePosterReveal', () => {
  it('toggles a tap on the poster when the device cannot hover', () => {
    expect(
      shouldTogglePosterReveal({
        canHover: false,
        targetIsInteractive: false,
        targetIsWithinHeader: true,
      }),
    ).toBe(true)
  })

  it('ignores taps on devices that can hover', () => {
    expect(
      shouldTogglePosterReveal({
        canHover: true,
        targetIsInteractive: false,
        targetIsWithinHeader: true,
      }),
    ).toBe(false)
  })

  it('ignores taps on controls inside the poster', () => {
    expect(
      shouldTogglePosterReveal({
        canHover: false,
        targetIsInteractive: true,
        targetIsWithinHeader: true,
      }),
    ).toBe(false)
  })

  it('ignores taps outside the poster', () => {
    expect(
      shouldTogglePosterReveal({
        canHover: false,
        targetIsInteractive: false,
        targetIsWithinHeader: false,
      }),
    ).toBe(false)
  })
})
