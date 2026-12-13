import type { Review } from '@plotline/payload-types'
import type { PayloadRequest } from 'payload'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Reviews } from '../../collections/reviews'
import { deleteProfileReview } from '../../collections/reviews/deleteProfileReview'
import { deleteProfileReviewEndpoint } from '../delete-profile-review'
import { requireProfileContext, requireServiceAuth } from '../helpers'

vi.mock('../helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../helpers')>()

  return {
    ...actual,
    requireProfileContext: vi.fn(async () => ({ profileId: 22 })),
    requireServiceAuth: vi.fn(async () => null),
  }
})

vi.mock('../../collections/reviews/deleteProfileReview', () => ({
  deleteProfileReview: vi.fn(),
}))

function createReq(id: number | string | undefined = 9) {
  const req = {
    payload: {},
    routeParams: id === undefined ? {} : { id },
  } as unknown as PayloadRequest

  return { req }
}

async function readResponse(req: PayloadRequest): Promise<Response> {
  const response = await deleteProfileReviewEndpoint.handler(req)

  if (!(response instanceof Response)) {
    throw new Error('Expected delete-profile-review handler to return a Response')
  }

  return response
}

describe('deleteProfileReviewEndpoint', () => {
  beforeEach(() => {
    vi.mocked(requireServiceAuth).mockResolvedValue(null)
    vi.mocked(requireProfileContext).mockResolvedValue({ profileId: 22 })
    vi.mocked(deleteProfileReview).mockReset()
    vi.mocked(deleteProfileReview).mockResolvedValue({ id: 9 } as Review)
  })

  it('is a reviews collection endpoint so Payload can route DELETE /api/reviews/profile/:id', () => {
    expect(Reviews.endpoints).toContain(deleteProfileReviewEndpoint)
    expect(deleteProfileReviewEndpoint.path).toBe('/profile/:id')
    expect(deleteProfileReviewEndpoint.method).toBe('delete')
  })

  it('deletes the owned review', async () => {
    const { req } = createReq('9')

    const response = await readResponse(req)

    expect(response.status).toBe(200)
    expect(deleteProfileReview).toHaveBeenCalledWith(req, { profileId: 22, reviewId: 9 })
    expect(await response.json()).toEqual({ id: 9 })
  })

  it('returns not found when the helper finds no owned row', async () => {
    vi.mocked(deleteProfileReview).mockResolvedValueOnce(null)
    const { req } = createReq(9)

    const response = await readResponse(req)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Review not found' })
  })

  it('rejects a review id that is not a positive integer', async () => {
    const { req } = createReq(0)

    const response = await readResponse(req)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Review id is required' })
    expect(deleteProfileReview).not.toHaveBeenCalled()
  })

  it('returns the auth response when the service key is missing', async () => {
    vi.mocked(requireServiceAuth).mockResolvedValueOnce(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    )
    const { req } = createReq(9)

    const response = await readResponse(req)

    expect(response.status).toBe(401)
    expect(deleteProfileReview).not.toHaveBeenCalled()
  })
})
