import type { Media } from '@plotline/payload-types'

import { describe, expect, it } from 'vitest'

import {
  formatEpisodeCount,
  mediaTypeLabel,
  toMediaDisplayFromMedia,
  toMediaDisplayFromTmdbResult,
} from '../media-display-helpers'

describe('mediaTypeLabel', () => {
  it('names a film and a series', () => {
    expect(mediaTypeLabel('movie')).toBe('Film')
    expect(mediaTypeLabel('tv')).toBe('Series')
  })
})

describe('formatEpisodeCount', () => {
  it('uses the singular when the series has one episode', () => {
    expect(formatEpisodeCount(1)).toBe('1 episode')
    expect(formatEpisodeCount(12)).toBe('12 episodes')
  })

  it('returns null when the count is missing', () => {
    expect(formatEpisodeCount(null)).toBeNull()
    expect(formatEpisodeCount(undefined)).toBeNull()
    expect(formatEpisodeCount(0)).toBeNull()
  })
})

describe('toMediaDisplayFromMedia', () => {
  it('keeps a movie backdrop', () => {
    expect(
      toMediaDisplayFromMedia(
        media({ backdropPath: '/movie.jpg', mediaType: 'movie', title: 'Heat' }),
      ),
    ).toMatchObject({
      backdropPath: '/movie.jpg',
      mediaType: 'movie',
      title: 'Heat',
    })
  })

  it('keeps a series backdrop', () => {
    expect(
      toMediaDisplayFromMedia(
        media({ backdropPath: '/series.jpg', mediaType: 'tv', title: 'The Wire' }),
      ),
    ).toMatchObject({
      backdropPath: '/series.jpg',
      mediaType: 'tv',
      title: 'The Wire',
    })
  })
})

describe('toMediaDisplayFromTmdbResult', () => {
  it('keeps a movie backdrop from search', () => {
    expect(
      toMediaDisplayFromTmdbResult({
        backdrop_path: '/movie.jpg',
        id: 550,
        media_type: 'movie',
        overview: 'A synopsis.',
        title: 'Fight Club',
      }),
    ).toMatchObject({
      backdropPath: '/movie.jpg',
      mediaType: 'movie',
      overview: 'A synopsis.',
      title: 'Fight Club',
    })
  })

  it('keeps a series backdrop from search', () => {
    expect(
      toMediaDisplayFromTmdbResult({
        backdrop_path: '/series.jpg',
        first_air_date: '2002-06-02',
        id: 1396,
        media_type: 'tv',
        name: 'Breaking Bad',
      }),
    ).toMatchObject({
      backdropPath: '/series.jpg',
      mediaType: 'tv',
      title: 'Breaking Bad',
    })
  })

  it('drops a result that is not a movie or series', () => {
    expect(toMediaDisplayFromTmdbResult({ id: 1 })).toBeNull()
  })
})

function media(overrides: Partial<Media> & Pick<Media, 'mediaType' | 'title'>): Media {
  return {
    createdAt: '2026-01-01T00:00:00.000Z',
    id: 1,
    tmdbId: 10,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}
