import { describe, expect, it } from 'vitest'

import { catalogUpsertTmdbError, parseCatalogMediaUpsertBody } from '../parse-catalog-media-upsert'

describe('parseCatalogMediaUpsertBody', () => {
  it('accepts a movie or series id', () => {
    expect(parseCatalogMediaUpsertBody({ mediaType: 'movie', tmdbId: 550 })).toEqual({
      ok: true,
      value: { mediaType: 'movie', tmdbId: 550 },
    })
    expect(parseCatalogMediaUpsertBody({ mediaType: 'tv', tmdbId: 1396 })).toEqual({
      ok: true,
      value: { mediaType: 'tv', tmdbId: 1396 },
    })
  })

  it('rejects a library status, a missing id, and a non-object', () => {
    expect(
      parseCatalogMediaUpsertBody({ mediaType: 'movie', status: 'planned', tmdbId: 550 }),
    ).toEqual({ error: 'Only mediaType and tmdbId can be set', ok: false })
    expect(parseCatalogMediaUpsertBody({ mediaType: 'show', tmdbId: 550 })).toEqual({
      error: 'mediaType must be movie or tv',
      ok: false,
    })
    expect(parseCatalogMediaUpsertBody({ mediaType: 'movie', tmdbId: 0 })).toEqual({
      error: 'tmdbId is required',
      ok: false,
    })
    expect(parseCatalogMediaUpsertBody(null)).toEqual({
      error: 'Request body must be an object',
      ok: false,
    })
  })
})

describe('catalogUpsertTmdbError', () => {
  it('keeps a missing title at 404 and turns an upstream failure into 502', () => {
    expect(catalogUpsertTmdbError(404)).toEqual({ error: 'Title not found', status: 404 })
    expect(catalogUpsertTmdbError(503)).toEqual({ error: 'TMDB request failed', status: 502 })
    expect(catalogUpsertTmdbError(429)).toEqual({ error: 'TMDB request failed', status: 429 })
  })
})
