import { after } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import type { CreateLibraryItemResult } from '../../types/mutations'

import { ensureFlatrateProviderKeysForMedia } from '../../services/ensure-flatrate-provider-keys'
import { createLibraryItem } from './create-library-item'

vi.mock('server-only', () => ({}))

vi.mock('next/server', () => ({
  after: vi.fn((task: () => unknown) => task()),
}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

vi.mock('../../services/ensure-flatrate-provider-keys', () => ({
  ensureFlatrateProviderKeysForMedia: vi.fn(),
}))

const result = {
  libraryItem: { media: 7 },
} as CreateLibraryItemResult

describe('createLibraryItem', () => {
  beforeEach(() => {
    vi.mocked(after).mockClear()
    vi.mocked(payloadFetch).mockReset()
    vi.mocked(ensureFlatrateProviderKeysForMedia).mockReset()
    vi.mocked(ensureFlatrateProviderKeysForMedia).mockResolvedValue(undefined)
  })

  it('refreshes flatrate providers after the create succeeds', async () => {
    vi.mocked(payloadFetch).mockResolvedValue(result)

    await expect(createLibraryItem('user_1', { mediaId: 7 })).resolves.toBe(result)
    expect(after).toHaveBeenCalledTimes(1)
    expect(ensureFlatrateProviderKeysForMedia).toHaveBeenCalledWith('user_1', 7)
  })

  it('does not refresh providers when the create fails', async () => {
    vi.mocked(payloadFetch).mockRejectedValue(new Error('Payload down'))

    await expect(createLibraryItem('user_1', { mediaId: 7 })).rejects.toThrow('Payload down')
    expect(after).not.toHaveBeenCalled()
    expect(ensureFlatrateProviderKeysForMedia).not.toHaveBeenCalled()
  })

  it('returns the library item when the provider refresh fails', async () => {
    const refreshError = new Error('TMDB down')
    const actual = await vi.importActual<typeof import('../../services/ensure-flatrate-provider-keys')>(
      '../../services/ensure-flatrate-provider-keys',
    )
    vi.mocked(ensureFlatrateProviderKeysForMedia).mockImplementation(
      actual.ensureFlatrateProviderKeysForMedia,
    )
    vi.mocked(payloadFetch).mockImplementation(async (_path, init) => {
      if (init?.method === 'POST') {
        return result
      }

      throw refreshError
    })
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      await expect(createLibraryItem('user_1', { mediaId: 7 })).resolves.toBe(result)
      await expect(vi.mocked(after).mock.results[0]?.value).resolves.toBeUndefined()
      expect(ensureFlatrateProviderKeysForMedia).toHaveBeenCalledWith('user_1', 7)
      expect(errorSpy).toHaveBeenCalledTimes(1)
      expect(errorSpy).toHaveBeenCalledWith(refreshError)
    } finally {
      errorSpy.mockRestore()
    }
  })
})
