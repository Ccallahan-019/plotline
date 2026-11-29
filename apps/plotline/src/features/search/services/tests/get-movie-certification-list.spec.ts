import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getMovieCertificationList,
  MOVIE_CERTIFICATION_LIST_TTL_MS,
  resetMovieCertificationListCache,
} from '../get-movie-certification-list'

const LIST = { certifications: { US: [{ certification: 'PG', order: 2 }] } }

describe('getMovieCertificationList', () => {
  beforeEach(() => {
    resetMovieCertificationListCache()
  })

  it('shares one request until the entry expires', async () => {
    const getMovieCertifications = vi.fn().mockResolvedValue(LIST)
    const client = { getMovieCertifications }

    await expect(getMovieCertificationList(client, 1_000)).resolves.toEqual(LIST)
    await expect(getMovieCertificationList(client, 2_000)).resolves.toEqual(LIST)
    expect(getMovieCertifications).toHaveBeenCalledTimes(1)

    await getMovieCertificationList(client, 1_000 + MOVIE_CERTIFICATION_LIST_TTL_MS)
    expect(getMovieCertifications).toHaveBeenCalledTimes(2)
  })

  it('does not replay a failed request', async () => {
    const getMovieCertifications = vi
      .fn()
      .mockRejectedValueOnce(new Error('TMDB down'))
      .mockResolvedValueOnce(LIST)
    const client = { getMovieCertifications }

    await expect(getMovieCertificationList(client, 1_000)).rejects.toThrow('TMDB down')
    await expect(getMovieCertificationList(client, 1_001)).resolves.toEqual(LIST)
    expect(getMovieCertifications).toHaveBeenCalledTimes(2)
  })
})
