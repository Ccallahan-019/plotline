import { describe, expect, it } from 'vitest'

import { showsPlatformGlyph } from './shows-platform-glyph'

describe('showsPlatformGlyph', () => {
  it('uses a glyph while logos load for a platform with no provider', () => {
    expect(showsPlatformGlyph('physical', true, null, 'loading')).toBe(true)
  })

  it('keeps the logo frame while a provider logo is still loading', () => {
    expect(showsPlatformGlyph('netflix', true, null, 'loading')).toBe(false)
  })

  it('keeps the logo frame when a logo path is present', () => {
    expect(showsPlatformGlyph('netflix', false, '/netflix.jpg', 'loading')).toBe(false)
    expect(showsPlatformGlyph('netflix', false, '/netflix.jpg', 'ready')).toBe(false)
  })

  it('uses a glyph when the platform has no logo', () => {
    expect(showsPlatformGlyph('netflix', false, null, 'loading')).toBe(true)
  })

  it('uses a glyph when the logo image fails', () => {
    expect(showsPlatformGlyph('netflix', false, '/netflix.jpg', 'error')).toBe(true)
  })
})
