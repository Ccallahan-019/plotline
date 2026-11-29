import { describe, expect, it } from 'vitest'

import { tmdbLogoUrl } from './tmdb-image-url'

describe('tmdbLogoUrl', () => {
  it('requests a w154 logo for the 64px platform tile', () => {
    expect(tmdbLogoUrl('/abc.jpg')).toBe('https://image.tmdb.org/t/p/w154/abc.jpg')
  })
})
