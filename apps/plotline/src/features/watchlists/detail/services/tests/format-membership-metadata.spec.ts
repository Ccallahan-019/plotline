import type { Media } from '@plotline/payload-types'

import { describe, expect, it } from 'vitest'

import { formatMembershipFactsLabel } from '../format-membership-metadata'

describe('formatMembershipFactsLabel', () => {
  it('returns null when media or both facts are missing', () => {
    expect(formatMembershipFactsLabel(null)).toBeNull()
    expect(formatMembershipFactsLabel(media({ mediaType: 'movie' }))).toBeNull()
    expect(
      formatMembershipFactsLabel(media({ mediaType: 'tv', runtime: 48, tvMeta: {} })),
    ).toBeNull()
  })

  it('joins a film genre with its runtime', () => {
    expect(
      formatMembershipFactsLabel(
        media({
          genres: [{ name: 'Drama', tmdbId: 18 }],
          mediaType: 'movie',
          runtime: 148,
        }),
      ),
    ).toBe('Drama · 2h 28m')
  })

  it('joins a series genre with its episode count', () => {
    expect(
      formatMembershipFactsLabel(
        media({
          genres: [{ name: 'Drama', tmdbId: 18 }],
          mediaType: 'tv',
          runtime: 47,
          tvMeta: { episodeCount: 62 },
        }),
      ),
    ).toBe('Drama · 62 episodes')
    expect(
      formatMembershipFactsLabel(
        media({
          genres: [{ name: 'Comedy', tmdbId: 35 }],
          mediaType: 'tv',
          tvMeta: { episodeCount: 1 },
        }),
      ),
    ).toBe('Comedy · 1 episode')
  })

  it('keeps whichever fact is present and skips a blank genre', () => {
    expect(
      formatMembershipFactsLabel(
        media({
          genres: [{ name: '  ', tmdbId: 1 }],
          mediaType: 'movie',
          runtime: 95,
        }),
      ),
    ).toBe('1h 35m')
    expect(
      formatMembershipFactsLabel(
        media({
          genres: [
            { name: ' ', tmdbId: 1 },
            { name: 'Crime', tmdbId: 80 },
          ],
          mediaType: 'movie',
        }),
      ),
    ).toBe('Crime')
  })
})

function media(overrides: Partial<Media>): Media {
  return overrides as Media
}
