import { beforeEach, describe, expect, it, vi } from 'vitest'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import { getProfileWatchRegion, getProfileWatchRegionStrict } from '../get-profile-watch-region'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/payload/payload-fetch', () => ({
  payloadFetch: vi.fn(),
}))

describe('getProfileWatchRegionStrict', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
  })

  it('returns the profile region as the code TMDB uses', async () => {
    vi.mocked(payloadFetch).mockResolvedValue({
      docs: [{ preferences: { region: 'uk' } }],
    })

    await expect(getProfileWatchRegionStrict('user_1')).resolves.toBe('GB')
    expect(payloadFetch).toHaveBeenCalledWith(
      '/api/profiles',
      expect.objectContaining({
        clerkUserId: 'user_1',
        searchParams: expect.objectContaining({
          'where[clerkUserId][equals]': 'user_1',
        }),
      }),
    )
  })

  it('uses the default region when the profile has none', async () => {
    vi.mocked(payloadFetch).mockResolvedValue({ docs: [{}] })

    await expect(getProfileWatchRegionStrict('user_1')).resolves.toBe('US')
  })

  it('rejects when the profile fetch fails', async () => {
    vi.mocked(payloadFetch).mockRejectedValue(new Error('profiles down'))

    await expect(getProfileWatchRegionStrict('user_1')).rejects.toThrow('profiles down')
  })
})

describe('getProfileWatchRegion', () => {
  beforeEach(() => {
    vi.mocked(payloadFetch).mockReset()
  })

  it('returns the profile region', async () => {
    vi.mocked(payloadFetch).mockResolvedValue({
      docs: [{ preferences: { region: 'uk' } }],
    })

    await expect(getProfileWatchRegion('user_1')).resolves.toBe('GB')
  })

  it('falls back to US when the profile fetch fails', async () => {
    vi.mocked(payloadFetch).mockRejectedValue(new Error('profiles down'))

    await expect(getProfileWatchRegion('user_1')).resolves.toBe('US')
  })
})
