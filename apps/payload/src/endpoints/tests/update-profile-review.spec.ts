import type { Review } from '@plotline/payload-types'
import type { PayloadRequest } from 'payload'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Reviews } from '../../collections/reviews'
import { updateOwnedProfileReview } from '../../collections/reviews/upsertProfileReview'
import { requireProfileContext, requireServiceAuth } from '../helpers'
import { updateProfileReviewEndpoint } from '../update-profile-review'

vi.mock('../helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../helpers')>()

  return {
    ...actual,
    requireProfileContext: vi.fn(async () => ({ profileId: 22 })),
    requireServiceAuth: vi.fn(async () => null),
  }
})

vi.mock('../../collections/reviews/upsertProfileReview', () => ({
  updateOwnedProfileReview: vi.fn(),
}))

const saved = { id: 9, media: 5, profile: 22, rating: 9 } as Review

function createReq(options: { body?: unknown; id?: number | string }) {
  const req = {
    json: async () => options.body,
    payload: {},
    routeParams: { id: options.id === undefined ? 9 : options.id },
  } as unknown as PayloadRequest

  return { req }
}

async function readResponse(req: PayloadRequest): Promise<Response> {
  const response = await updateProfileReviewEndpoint.handler(req)

  if (!(response instanceof Response)) {
    throw new Error('Expected update-profile-review handler to return a Response')
  }

  return response
}

describe('updateProfileReviewEndpoint', () => {
  beforeEach(() => {
    vi.mocked(requireServiceAuth).mockResolvedValue(null)
    vi.mocked(requireProfileContext).mockResolvedValue({ profileId: 22 })
    vi.mocked(updateOwnedProfileReview).mockReset()
    vi.mocked(updateOwnedProfileReview).mockResolvedValue(saved)
  })

  it('is a reviews collection endpoint so Payload can route PATCH /api/reviews/profile/:id', () => {
    expect(Reviews.endpoints).toContain(updateProfileReviewEndpoint)
    expect(updateProfileReviewEndpoint.path).toBe('/profile/:id')
    expect(updateProfileReviewEndpoint.method).toBe('patch')
  })

  it('updates that review id and leaves body out when the patch omits it', async () => {
    const { req } = createReq({ body: { rating: 9 } })

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(updateOwnedProfileReview).toHaveBeenCalledWith(req, {
      profileId: 22,
      rating: 9,
      reviewId: 9,
    })
    expect(await response.json()).toEqual({ review: saved })
  })

  it('forwards an empty body without a rating so the stored score can stay', async () => {
    const { req } = createReq({ body: { body: '' } })

    await readResponse(req)

    expect(updateOwnedProfileReview).toHaveBeenCalledWith(req, {
      body: '',
      profileId: 22,
      reviewId: 9,
    })
  })

  it('passes a friends visibility and a cleared spoiler flag', async () => {
    const { req } = createReq({
      body: { containsSpoilers: false, visibility: 'friends' },
    })

    await readResponse(req)

    expect(updateOwnedProfileReview).toHaveBeenCalledWith(req, {
      containsSpoilers: false,
      profileId: 22,
      reviewId: 9,
      visibility: 'friends',
    })
  })

  it('returns not found when that owned row is gone', async () => {
    vi.mocked(updateOwnedProfileReview).mockResolvedValueOnce(null)
    const { req } = createReq({ body: { rating: 8 } })

    const response = await readResponse(req)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Review not found' })
    expect(updateOwnedProfileReview).toHaveBeenCalledWith(req, {
      profileId: 22,
      rating: 8,
      reviewId: 9,
    })
  })

  it('rejects watchedAt so a partial edit cannot clear the watched date', async () => {
    const { req } = createReq({
      body: { rating: 8, watchedAt: '2026-01-02T00:00:00.000Z' },
    })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'Only rating, body, containsSpoilers, and visibility can be updated',
    })
    expect(updateOwnedProfileReview).not.toHaveBeenCalled()
  })

  it('rejects an empty patch', async () => {
    const { req } = createReq({ body: {} })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'At least one of rating, body, containsSpoilers, or visibility is required',
    })
  })

  it('rejects a review id that is not a positive integer', async () => {
    const { req } = createReq({ body: { rating: 8 }, id: 'nope' })

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Review id is required' })
    expect(updateOwnedProfileReview).not.toHaveBeenCalled()
  })

  it('returns the auth response when the service key is missing', async () => {
    vi.mocked(requireServiceAuth).mockResolvedValueOnce(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    )
    const { req } = createReq({ body: { rating: 8 } })

    const response = await readResponse(req)

    expect(response.status).toBe(401)
    expect(updateOwnedProfileReview).not.toHaveBeenCalled()
  })
})
