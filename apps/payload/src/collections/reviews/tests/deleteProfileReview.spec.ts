import type { PayloadRequest } from 'payload'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { runInPayloadTransaction } from '../../../utilities/runInPayloadTransaction'
import { deleteProfileReview } from '../deleteProfileReview'

vi.mock('../../../utilities/runInPayloadTransaction', () => ({
  runInPayloadTransaction: vi.fn(async (_req: unknown, fn: () => Promise<unknown>) => fn()),
}))

function createReq(existing?: { id: number } | null) {
  const find = vi.fn(async () => ({
    docs: existing ? [existing] : [],
  }))
  const remove = vi.fn(async () => existing ?? { id: 9 })
  const req = {
    payload: {
      delete: remove,
      find,
    },
  } as unknown as PayloadRequest

  return { find, remove, req }
}

describe('deleteProfileReview', () => {
  beforeEach(() => {
    vi.mocked(runInPayloadTransaction).mockClear()
  })

  it('deletes the owned review row', async () => {
    const { find, remove, req } = createReq({ id: 9 })

    const deleted = await deleteProfileReview(req, { profileId: 22, reviewId: 9 })

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reviews',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        req,
        where: {
          and: [{ id: { equals: 9 } }, { profile: { equals: 22 } }],
        },
      }),
    )
    expect(remove).toHaveBeenCalledWith({
      collection: 'reviews',
      depth: 0,
      id: 9,
      overrideAccess: true,
      req,
    })
    expect(runInPayloadTransaction).toHaveBeenCalledOnce()
    expect(deleted).toEqual({ id: 9 })
  })

  it('returns null and does not delete when the profile has no such row', async () => {
    const { find, remove, req } = createReq()

    const deleted = await deleteProfileReview(req, { profileId: 22, reviewId: 9 })

    expect(deleted).toBeNull()
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          and: [{ id: { equals: 9 } }, { profile: { equals: 22 } }],
        },
      }),
    )
    expect(remove).not.toHaveBeenCalled()
  })

  it('rejects a non-positive review id before reading', async () => {
    const { find, req } = createReq({ id: 9 })

    await expect(deleteProfileReview(req, { profileId: 22, reviewId: 0 })).rejects.toThrow(
      'Review id is required',
    )
    expect(find).not.toHaveBeenCalled()
    expect(runInPayloadTransaction).not.toHaveBeenCalled()
  })
})
