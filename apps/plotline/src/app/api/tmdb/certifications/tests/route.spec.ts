import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { getMovieCertifications, getProfileWatchRegion } = vi.hoisted(() => ({
  getMovieCertifications: vi.fn(),
  getProfileWatchRegion: vi.fn(),
}))

vi.mock('@/lib/api/require-clerk-user-id', () => ({
  requireClerkUserId: vi.fn(async () => ({ clerkUserId: 'user_1' })),
}))

vi.mock('@/features/search/services/get-profile-watch-region', () => ({
  getProfileWatchRegion,
}))

vi.mock('@plotline/shared/tmdb', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@plotline/shared/tmdb')>()),
  createTmdbClient: () => ({ getMovieCertifications }),
}))

import { resetMovieCertificationListCache } from '@/features/search/services/get-movie-certification-list'

import { GET } from '../route'

describe('GET /api/tmdb/certifications', () => {
  beforeEach(() => {
    vi.stubEnv('TMDB_READ_ACCESS_TOKEN', 'token')
    getMovieCertifications.mockReset()
    getProfileWatchRegion.mockReset()
    resetMovieCertificationListCache()
  })

  it('reuses the TMDB list across requests and still follows each profile region', async () => {
    getMovieCertifications.mockResolvedValue({
      certifications: {
        GB: [{ certification: '12A', order: 3 }],
        US: [{ certification: 'PG-13', order: 3 }],
      },
    })
    getProfileWatchRegion.mockResolvedValueOnce('US').mockResolvedValueOnce('GB')

    const us = await (await GET()).json()
    const gb = await (await GET()).json()

    expect(getMovieCertifications).toHaveBeenCalledTimes(1)
    expect(us.region).toBe('US')
    expect(gb).toEqual({
      certifications: [{ certification: '12A', order: 3 }],
      region: 'GB',
    })
  })

  it('returns the profile region list and does not share the response', async () => {
    getProfileWatchRegion.mockResolvedValue('US')
    getMovieCertifications.mockResolvedValue({
      certifications: {
        GB: [{ certification: '12A', order: 3 }],
        US: [
          { certification: 'R', order: 4 },
          { certification: 'NR', order: 0 },
          { certification: 'PG-13', order: 3 },
        ],
      },
    })

    const response = await GET()

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(getProfileWatchRegion).toHaveBeenCalledWith('user_1')
    await expect(response.json()).resolves.toEqual({
      certifications: [
        { certification: 'PG-13', order: 3 },
        { certification: 'R', order: 4 },
      ],
      region: 'US',
    })
  })

  it('answers 503 when TMDB is not configured', async () => {
    vi.stubEnv('TMDB_READ_ACCESS_TOKEN', '')

    expect((await GET()).status).toBe(503)
    expect(getMovieCertifications).not.toHaveBeenCalled()
  })
})
