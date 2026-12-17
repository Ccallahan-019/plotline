import type { TmdbMovieDetails, TmdbTvDetails } from '@plotline/shared/tmdb'

import { mapMovieDetailsToUpsertInput, mapTvDetailsToUpsertInput } from '@plotline/shared/tmdb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import { upsertCatalogMedia } from '../upsert-catalog-media'

const { getMovieDetails, getTvDetails } = vi.hoisted(() => ({
  getMovieDetails: vi.fn(),
  getTvDetails: vi.fn(),
}))

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

vi.mock('@plotline/shared/tmdb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@plotline/shared/tmdb')>()

  return {
    ...actual,
    createTmdbClient: () => ({
      getMovieDetails,
      getTvDetails,
    }),
  }
})

const movieDetails = { id: 550, title: 'Fight Club', vote_average: 8.4 } as TmdbMovieDetails
const tvDetails = { id: 1396, name: 'Breaking Bad' } as TmdbTvDetails

describe('upsertCatalogMedia', () => {
  const originalToken = process.env.TMDB_READ_ACCESS_TOKEN

  beforeEach(() => {
    process.env.TMDB_READ_ACCESS_TOKEN = 'test-token'
    getMovieDetails.mockReset()
    getTvDetails.mockReset()
    vi.mocked(payloadFetch).mockReset()
  })

  afterEach(() => {
    if (originalToken === undefined) {
      delete process.env.TMDB_READ_ACCESS_TOKEN
    } else {
      process.env.TMDB_READ_ACCESS_TOKEN = originalToken
    }
  })

  it('posts mapped movie details to the catalog upsert', async () => {
    getMovieDetails.mockResolvedValue(movieDetails)
    vi.mocked(payloadFetch).mockResolvedValue({ doc: { id: 7, title: 'Fight Club' } })

    await expect(
      upsertCatalogMedia('user_1', { mediaType: 'movie', tmdbId: 550 }),
    ).resolves.toEqual({ id: 7, title: 'Fight Club' })

    expect(getMovieDetails).toHaveBeenCalledWith(550)
    expect(getTvDetails).not.toHaveBeenCalled()
    expect(payloadFetch).toHaveBeenCalledWith('/api/tmdb/upsert', {
      body: mapMovieDetailsToUpsertInput(movieDetails),
      clerkUserId: 'user_1',
      method: 'POST',
    })
  })

  it('posts mapped series details to the catalog upsert', async () => {
    getTvDetails.mockResolvedValue(tvDetails)
    vi.mocked(payloadFetch).mockResolvedValue({ doc: { id: 8, title: 'Breaking Bad' } })

    await expect(upsertCatalogMedia('user_1', { mediaType: 'tv', tmdbId: 1396 })).resolves.toEqual({
      id: 8,
      title: 'Breaking Bad',
    })

    expect(getTvDetails).toHaveBeenCalledWith(1396)
    expect(getMovieDetails).not.toHaveBeenCalled()
    expect(payloadFetch).toHaveBeenCalledWith('/api/tmdb/upsert', {
      body: mapTvDetailsToUpsertInput(tvDetails),
      clerkUserId: 'user_1',
      method: 'POST',
    })
  })

  it('does not call Payload when TMDB is not configured', async () => {
    delete process.env.TMDB_READ_ACCESS_TOKEN

    await expect(upsertCatalogMedia('user_1', { mediaType: 'movie', tmdbId: 550 })).rejects.toThrow(
      'TMDB is not configured',
    )
    expect(payloadFetch).not.toHaveBeenCalled()
    expect(getMovieDetails).not.toHaveBeenCalled()
  })
})
