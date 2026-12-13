import type { Review } from '@plotline/payload-types'
import type { PayloadRequest } from 'payload'

import { APIError } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Reviews } from '../../collections/reviews'
import { upsertProfileReview } from '../../collections/reviews/upsertProfileReview'
import { requireProfileContext, requireServiceAuth } from '../helpers'
import { upsertProfileReviewEndpoint } from '../upsert-profile-review'

vi.mock('../helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../helpers')>()

  return {
    ...actual,
    requireProfileContext: vi.fn(async () => ({ profileId: 22 })),
    requireServiceAuth: vi.fn(async () => null),
  }
})

vi.mock('../../collections/reviews/upsertProfileReview', () => ({
  upsertProfileReview: vi.fn(),
}))

const saved = { id: 9, media: 5, profile: 22, rating: 8 } as Review

function createReq(body: unknown, mediaExists = true) {
  const find = vi.fn(async () => ({
    docs: mediaExists ? [{ id: 5 }] : [],
  }))
  const req = {
    json: async () => body,
    payload: { find },
  } as unknown as PayloadRequest

  return { find, req }
}

async function readResponse(req: PayloadRequest): Promise<Response> {
  const response = await upsertProfileReviewEndpoint.handler(req)

  if (!(response instanceof Response)) {
    throw new Error('Expected upsert-profile-review handler to return a Response')
  }

  return response
}

describe('upsertProfileReviewEndpoint', () => {
  beforeEach(() => {
    vi.mocked(requireServiceAuth).mockResolvedValue(null)
    vi.mocked(requireProfileContext).mockResolvedValue({ profileId: 22 })
    vi.mocked(upsertProfileReview).mockReset()
    vi.mocked(upsertProfileReview).mockResolvedValue(saved)
  })

  it('is a reviews collection endpoint so Payload can route PUT /api/reviews/profile', () => {
    expect(Reviews.endpoints).toContain(upsertProfileReviewEndpoint)
    expect(upsertProfileReviewEndpoint.path).toBe('/profile')
    expect(upsertProfileReviewEndpoint.method).toBe('put')
  })

  it('upserts for the service profile and leaves body out when it is omitted', async () => {
    const { find, req } = createReq({ mediaId: 5, rating: 8 })

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'media',
        overrideAccess: true,
        where: { id: { equals: 5 } },
      }),
    )
    expect(upsertProfileReview).toHaveBeenCalledWith(req, {
      mediaId: 5,
      profileId: 22,
      rating: 8,
    })
    expect(await response.json()).toEqual({ review: saved })
  })

  it('forwards an explicit body, visibility, spoiler flag, and watched date', async () => {
    const { req } = createReq({
      body: '  note  ',
      containsSpoilers: false,
      mediaId: '5',
      rating: 10,
      visibility: 'public',
      watchedAt: '2026-01-02T00:00:00.000Z',
    })

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(upsertProfileReview).toHaveBeenCalledWith(req, {
      body: '  note  ',
      containsSpoilers: false,
      mediaId: 5,
      profileId: 22,
      rating: 10,
      visibility: 'public',
      watchedAt: '2026-01-02T00:00:00.000Z',
    })
  })

  it('forwards a null body so the helper can clear stored text', async () => {
    const { req } = createReq({ body: null, mediaId: 5, rating: 0.5 })

    await readResponse(req)

    expect(upsertProfileReview).toHaveBeenCalledWith(req, {
      body: null,
      mediaId: 5,
      profileId: 22,
      rating: 0.5,
    })
  })

  it('rejects a rating that is not a half step', async () => {
    const { find, req } = createReq({ mediaId: 5, rating: 0.7 })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'Rating must be between 0.5 and 10 in 0.5 increments',
    })
    expect(find).not.toHaveBeenCalled()
    expect(upsertProfileReview).not.toHaveBeenCalled()
  })

  it('rejects a missing rating', async () => {
    const { req } = createReq({ mediaId: 5 })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Rating is required' })
    expect(upsertProfileReview).not.toHaveBeenCalled()
  })

  it('rejects unknown fields', async () => {
    const { req } = createReq({ mediaId: 5, profile: 1, rating: 8 })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'Only mediaId, rating, body, containsSpoilers, visibility, and watchedAt can be set',
    })
    expect(upsertProfileReview).not.toHaveBeenCalled()
  })

  it('rejects unlisted visibility', async () => {
    const { req } = createReq({ mediaId: 5, rating: 8, visibility: 'unlisted' })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'visibility must be private, friends, or public',
    })
  })

  it('returns not found when the media row does not exist', async () => {
    const { req } = createReq({ mediaId: 5, rating: 8 }, false)

    const response = await readResponse(req)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Media not found' })
    expect(upsertProfileReview).not.toHaveBeenCalled()
  })

  it('returns the helper error when the write rejects the rating', async () => {
    vi.mocked(upsertProfileReview).mockRejectedValueOnce(
      new APIError('Rating must be between 0.5 and 10 in 0.5 increments', 400),
    )
    const { req } = createReq({ mediaId: 5, rating: 8 })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'Rating must be between 0.5 and 10 in 0.5 increments',
    })
  })

  it('returns the auth response when the service key is missing', async () => {
    vi.mocked(requireServiceAuth).mockResolvedValueOnce(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    )
    const { find, req } = createReq({ mediaId: 5, rating: 8 })

    const response = await readResponse(req)

    expect(response.status).toBe(401)
    expect(find).not.toHaveBeenCalled()
    expect(upsertProfileReview).not.toHaveBeenCalled()
  })

  it('returns the profile response when the clerk user has no profile', async () => {
    vi.mocked(requireProfileContext).mockResolvedValueOnce(
      Response.json({ error: 'Profile not found for clerk user' }, { status: 404 }),
    )
    const { req } = createReq({ mediaId: 5, rating: 8 })

    const response = await readResponse(req)

    expect(response.status).toBe(404)
    expect(upsertProfileReview).not.toHaveBeenCalled()
  })
})
