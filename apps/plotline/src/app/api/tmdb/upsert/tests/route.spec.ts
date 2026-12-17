import { TmdbError } from '@plotline/shared/tmdb'
import { NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { requireClerkUserId, upsertCatalogMedia } = vi.hoisted(() => ({
  requireClerkUserId: vi.fn(),
  upsertCatalogMedia: vi.fn(),
}))

vi.mock('server-only', () => ({}))

vi.mock('@/lib/api/require-clerk-user-id', () => ({
  requireClerkUserId,
}))

vi.mock('@/features/reviews/services/upsert-catalog-media', () => ({
  upsertCatalogMedia,
}))

import { POST } from '../route'

describe('POST /api/tmdb/upsert', () => {
  beforeEach(() => {
    requireClerkUserId.mockReset()
    requireClerkUserId.mockResolvedValue({ clerkUserId: 'user_1' })
    upsertCatalogMedia.mockReset()
    vi.stubEnv('TMDB_READ_ACCESS_TOKEN', 'token')
  })

  it('returns the catalog row for a movie id', async () => {
    const media = { id: 7, title: 'Fight Club' }
    upsertCatalogMedia.mockResolvedValue(media)

    const response = await call({ mediaType: 'movie', tmdbId: 550 })

    expect(response.status).toBe(200)
    expect(upsertCatalogMedia).toHaveBeenCalledWith('user_1', { mediaType: 'movie', tmdbId: 550 })
    await expect(response.json()).resolves.toEqual({ media })
  })

  it('returns the auth response when the user is signed out', async () => {
    requireClerkUserId.mockResolvedValue(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    )

    expect((await call({ mediaType: 'movie', tmdbId: 550 })).status).toBe(401)
    expect(upsertCatalogMedia).not.toHaveBeenCalled()
  })

  it('answers 503 when TMDB is not configured', async () => {
    vi.stubEnv('TMDB_READ_ACCESS_TOKEN', '')

    expect((await call({ mediaType: 'movie', tmdbId: 550 })).status).toBe(503)
    expect(upsertCatalogMedia).not.toHaveBeenCalled()
  })

  it('rejects an invalid body before upserting', async () => {
    const response = await POST(
      new Request('http://localhost/api/tmdb/upsert', {
        body: '{',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      }),
    )

    expect(response.status).toBe(400)
    expect((await call({ mediaType: 'movie', status: 'planned', tmdbId: 550 })).status).toBe(400)
    expect(upsertCatalogMedia).not.toHaveBeenCalled()
  })

  it('maps a missing TMDB title to 404 and an upstream failure to 502', async () => {
    upsertCatalogMedia.mockRejectedValueOnce(new TmdbError('missing', 404, '/movie/550'))
    expect((await call({ mediaType: 'movie', tmdbId: 550 })).status).toBe(404)

    upsertCatalogMedia.mockRejectedValueOnce(new TmdbError('down', 503, '/movie/550'))
    expect((await call({ mediaType: 'movie', tmdbId: 550 })).status).toBe(502)
  })
})

function call(body: unknown) {
  return POST(
    new Request('http://localhost/api/tmdb/upsert', {
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    }),
  )
}
