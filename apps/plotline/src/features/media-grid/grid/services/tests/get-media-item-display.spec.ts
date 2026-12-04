import { describe, expect, it } from 'vitest'

import { getMediaItemDisplay } from '../get-media-item-display'

describe('getMediaItemDisplay', () => {
  it('returns the year and leaves the media type to the icon', () => {
    expect(
      getMediaItemDisplay({
        media: { mediaType: 'movie', releaseDate: '2020-05-01', title: 'Heat' },
      }),
    ).toMatchObject({
      lengthLabel: null,
      releaseYear: '2020',
      subtitle: null,
    })
  })

  it('includes the length on the list variant', () => {
    expect(
      getMediaItemDisplay({
        media: { episodeCount: 12, mediaType: 'tv', releaseDate: '2019-01-01', title: 'Show' },
        variant: 'list',
      }).lengthLabel,
    ).toBe('12 episodes')
  })

  it('keeps a custom subtitle', () => {
    expect(
      getMediaItemDisplay({
        media: { mediaType: 'movie', title: 'Heat' },
        subtitle: 'Custom',
      }).subtitle,
    ).toBe('Custom')
  })
})
