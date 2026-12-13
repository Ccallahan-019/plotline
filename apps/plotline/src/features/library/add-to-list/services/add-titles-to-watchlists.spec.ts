import { after } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import { ensureFlatrateProviderKeysForMediaIds } from '../../services/ensure-flatrate-provider-keys'
import { addTitlesToWatchlists } from './add-titles-to-watchlists'
import { enrichAddToListInput } from './enrich-add-to-list-input'

vi.mock('server-only', () => ({}))

vi.mock('next/server', () => ({
  after: vi.fn((task: () => unknown) => task()),
}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

vi.mock('../../services/ensure-flatrate-provider-keys', () => ({
  ensureFlatrateProviderKeysForMedia: vi.fn(),
  ensureFlatrateProviderKeysForMediaIds: vi.fn(),
}))

vi.mock('./enrich-add-to-list-input', () => ({
  enrichAddToListInput: vi.fn(async (input: unknown) => input),
}))

const result = {
  alreadyPresent: 1,
  created: 2,
  mediaIds: [8, 5, 8],
  watchlistSlugs: ['queue', 'challenge'],
}

describe('addTitlesToWatchlists', () => {
  beforeEach(() => {
    vi.mocked(after).mockClear()
    vi.mocked(payloadFetch).mockReset()
    vi.mocked(enrichAddToListInput).mockClear()
    vi.mocked(ensureFlatrateProviderKeysForMediaIds).mockReset()
    vi.mocked(ensureFlatrateProviderKeysForMediaIds).mockResolvedValue(undefined)
  })

  it('enriches each title, posts one batch, and refreshes each catalog row once', async () => {
    vi.mocked(enrichAddToListInput).mockImplementation(async (input) => ({
      ...input,
      overview: 'enriched',
    }))
    vi.mocked(payloadFetch).mockResolvedValue(result)
    const input = {
      titles: [
        { mediaType: 'movie' as const, title: 'Arrival', tmdbId: 329865 },
        { mediaType: 'tv' as const, title: 'The Wire', tmdbId: 1398 },
      ],
      watchlistIds: [3, 8],
    }

    await expect(addTitlesToWatchlists('user_1', input)).resolves.toBe(result)
    expect(enrichAddToListInput).toHaveBeenCalledTimes(2)
    expect(payloadFetch).toHaveBeenCalledWith('/api/library/add-to-lists', {
      body: {
        titles: [
          { mediaType: 'movie', overview: 'enriched', title: 'Arrival', tmdbId: 329865 },
          { mediaType: 'tv', overview: 'enriched', title: 'The Wire', tmdbId: 1398 },
        ],
        watchlistIds: [3, 8],
      },
      clerkUserId: 'user_1',
      method: 'POST',
    })
    expect(after).toHaveBeenCalledOnce()
    expect(ensureFlatrateProviderKeysForMediaIds).toHaveBeenCalledWith('user_1', [8, 5])
  })

  it('forwards a batch over the title cap without loading TMDB details', async () => {
    vi.mocked(payloadFetch).mockResolvedValue(result)
    const titles = Array.from({ length: 101 }, (_, index) => ({
      mediaType: 'movie' as const,
      title: `Title ${index}`,
      tmdbId: index + 1,
    }))

    await addTitlesToWatchlists('user_1', { titles, watchlistIds: [3] })

    expect(enrichAddToListInput).not.toHaveBeenCalled()
    expect(payloadFetch).toHaveBeenCalledWith(
      '/api/library/add-to-lists',
      expect.objectContaining({
        body: { titles, watchlistIds: [3] },
      }),
    )
  })

  it('forwards a batch over the title and watchlist pair cap without loading TMDB details', async () => {
    vi.mocked(payloadFetch).mockResolvedValue(result)
    const titles = Array.from({ length: 100 }, (_, index) => ({
      mediaType: 'movie' as const,
      title: `Title ${index}`,
      tmdbId: index + 1,
    }))

    await addTitlesToWatchlists('user_1', { titles, watchlistIds: [1, 2, 3, 4, 5, 6] })

    expect(enrichAddToListInput).not.toHaveBeenCalled()
  })

  it('forwards a body without a title list so Payload can reject it', async () => {
    vi.mocked(payloadFetch).mockResolvedValue(result)

    await addTitlesToWatchlists('user_1', { watchlistIds: [3] })

    expect(enrichAddToListInput).not.toHaveBeenCalled()
    expect(payloadFetch).toHaveBeenCalledWith(
      '/api/library/add-to-lists',
      expect.objectContaining({
        body: { watchlistIds: [3] },
      }),
    )
  })

  it('does not refresh providers when the batch fails', async () => {
    vi.mocked(payloadFetch).mockRejectedValue(new Error('Payload down'))

    await expect(
      addTitlesToWatchlists('user_1', {
        titles: [{ mediaType: 'movie', title: 'Arrival', tmdbId: 329865 }],
        watchlistIds: [3],
      }),
    ).rejects.toThrow('Payload down')
    expect(after).not.toHaveBeenCalled()
    expect(ensureFlatrateProviderKeysForMediaIds).not.toHaveBeenCalled()
  })
})
