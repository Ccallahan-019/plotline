import { describe, expect, it } from 'vitest'

import { searchQueryKeys } from '../query-keys'

describe('tmdbMovieCertifications', () => {
  it('keeps each region in its own cache entry', () => {
    expect(searchQueryKeys.tmdbMovieCertifications()).toEqual([
      'tmdb-movie-certifications',
      'current',
    ])
    expect(searchQueryKeys.tmdbMovieCertifications('GB')).toEqual([
      'tmdb-movie-certifications',
      'GB',
    ])
    expect(searchQueryKeys.tmdbMovieCertifications('US')).not.toEqual(
      searchQueryKeys.tmdbMovieCertifications('GB'),
    )
  })
})
