import { describe, expect, it } from 'vitest'

import { mergedWatchProviders, watchProviderNameById } from '../catalog-filter-options'

describe('mergedWatchProviders', () => {
  it('keeps the movie name when an id is on both lists and sorts by name', () => {
    const movieProviders = [
      { id: 8, name: 'Netflix' },
      { id: 3, name: 'Hulu' },
      { id: 4, name: 'Hulu' },
    ]
    const tvProviders = [
      { id: 8, name: 'Netflix US' },
      { id: 2, name: 'Apple TV' },
      { id: 9, name: 'Prime Video' },
    ]

    expect(mergedWatchProviders(movieProviders, tvProviders)).toEqual([
      { id: 2, name: 'Apple TV' },
      { id: 3, name: 'Hulu' },
      { id: 4, name: 'Hulu' },
      { id: 8, name: 'Netflix' },
      { id: 9, name: 'Prime Video' },
    ])
    expect(movieProviders).toEqual([
      { id: 8, name: 'Netflix' },
      { id: 3, name: 'Hulu' },
      { id: 4, name: 'Hulu' },
    ])
    expect(tvProviders[0]).toEqual({ id: 8, name: 'Netflix US' })
  })

  it('returns an empty list when neither catalog has providers', () => {
    expect(mergedWatchProviders([], [])).toEqual([])
  })
})

describe('watchProviderNameById', () => {
  it('keys the merged names by provider id', () => {
    const providers = mergedWatchProviders(
      [{ id: 8, name: 'Netflix' }],
      [{ id: 9, name: 'Prime Video' }],
    )

    expect(watchProviderNameById(providers)).toEqual(
      new Map([
        [8, 'Netflix'],
        [9, 'Prime Video'],
      ]),
    )
  })
})
