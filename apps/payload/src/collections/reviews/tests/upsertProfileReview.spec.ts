import type { PayloadRequest } from 'payload'

import { APIError } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { runInPayloadTransaction } from '../../../utilities/runInPayloadTransaction'
import { withLibraryItemCreateLock } from '../../watch-events/utils/withLibraryItemRowLock'
import { updateOwnedProfileReview, upsertProfileReview } from '../upsertProfileReview'

vi.mock('../../../utilities/runInPayloadTransaction', () => ({
  runInPayloadTransaction: vi.fn(async (_req: unknown, fn: () => Promise<unknown>) => fn()),
}))

vi.mock('../../watch-events/utils/withLibraryItemRowLock', () => ({
  withLibraryItemCreateLock: vi.fn(
    async (_req: unknown, _profileId: unknown, _mediaId: unknown, fn: () => Promise<unknown>) =>
      fn(),
  ),
}))

function createReq(existing?: { id: number } | null) {
  const find = vi.fn(async () => ({
    docs: existing ? [existing] : [],
  }))
  const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    id: 9,
    ...data,
  }))
  const update = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    id: existing?.id ?? 9,
    ...data,
  }))
  const req = {
    payload: {
      create,
      find,
      update,
    },
  } as unknown as PayloadRequest

  return { create, find, req, update }
}

describe('upsertProfileReview', () => {
  beforeEach(() => {
    vi.mocked(runInPayloadTransaction).mockClear()
    vi.mocked(withLibraryItemCreateLock).mockClear()
  })

  it('creates a review for the profile and media', async () => {
    const { create, find, req, update } = createReq()

    const review = await upsertProfileReview(req, {
      mediaId: 5,
      profileId: 22,
      rating: 8,
    })

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reviews',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        req,
        where: {
          and: [{ profile: { equals: 22 } }, { media: { equals: 5 } }],
        },
      }),
    )
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reviews',
        data: {
          media: 5,
          profile: 22,
          rating: 8,
          visibility: 'private',
        },
        depth: 0,
        overrideAccess: true,
        req,
      }),
    )
    expect(update).not.toHaveBeenCalled()
    expect(runInPayloadTransaction).toHaveBeenCalledOnce()
    expect(withLibraryItemCreateLock).toHaveBeenCalledWith(req, 22, 5, expect.any(Function))
    expect(review).toMatchObject({ id: 9, media: 5, profile: 22, rating: 8, visibility: 'private' })
  })

  it('keeps a visibility sent with a new review', async () => {
    const { create, req } = createReq()

    await upsertProfileReview(req, {
      mediaId: 5,
      profileId: 22,
      rating: 8,
      visibility: 'friends',
    })

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ visibility: 'friends' }),
      }),
    )
  })

  it('updates the rating and leaves the stored body out of the write when body is omitted', async () => {
    const { create, req, update } = createReq({ id: 9 })

    await upsertProfileReview(req, {
      mediaId: 5,
      profileId: 22,
      rating: 9,
    })

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reviews',
        data: { rating: 9 },
        depth: 0,
        id: 9,
        overrideAccess: true,
        req,
      }),
    )
    expect(create).not.toHaveBeenCalled()
  })

  it('clears the body when an empty value is sent', async () => {
    for (const body of [null, '', '  \n'] as const) {
      const { req, update } = createReq({ id: 9 })

      await upsertProfileReview(req, {
        body,
        mediaId: 5,
        profileId: 22,
        rating: 8,
      })

      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { body: null, rating: 8 },
        }),
      )
    }
  })

  it('stores a trimmed body when one is sent', async () => {
    const { req, update } = createReq({ id: 9 })

    await upsertProfileReview(req, {
      body: '  A real review  ',
      mediaId: 5,
      profileId: 22,
      rating: 8,
    })

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { body: 'A real review', rating: 8 },
      }),
    )
  })

  it('writes optional fields that were sent', async () => {
    const { req, update } = createReq({ id: 9 })

    await upsertProfileReview(req, {
      containsSpoilers: false,
      mediaId: 5,
      profileId: 22,
      rating: 7.5,
      visibility: 'public',
      watchedAt: '  2026-01-02T00:00:00.000Z  ',
    })

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          containsSpoilers: false,
          rating: 7.5,
          visibility: 'public',
          watchedAt: '2026-01-02T00:00:00.000Z',
        },
      }),
    )
  })

  it('clears watchedAt when it is explicitly empty', async () => {
    const { req, update } = createReq({ id: 9 })

    await upsertProfileReview(req, {
      mediaId: 5,
      profileId: 22,
      rating: 8,
      watchedAt: '   ',
    })

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { rating: 8, watchedAt: null },
      }),
    )
  })

  it('rejects a rating that is not a half step before reading or writing', async () => {
    const { create, find, req, update } = createReq()

    await expect(
      upsertProfileReview(req, { mediaId: 5, profileId: 22, rating: 0.7 }),
    ).rejects.toThrow(APIError)
    await expect(
      upsertProfileReview(req, { mediaId: 5, profileId: 22, rating: 0.7 }),
    ).rejects.toThrow('Rating must be between 0.5 and 10 in 0.5 increments')
    expect(find).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
    expect(runInPayloadTransaction).not.toHaveBeenCalled()
  })

  it('rejects a missing rating', async () => {
    const { find, req } = createReq()

    await expect(
      upsertProfileReview(req, {
        mediaId: 5,
        profileId: 22,
        rating: undefined as unknown as number,
      }),
    ).rejects.toThrow('Rating is required')
    expect(find).not.toHaveBeenCalled()
  })

  it('rejects a non-positive media id', async () => {
    const { find, req } = createReq()

    await expect(upsertProfileReview(req, { mediaId: 0, profileId: 22, rating: 8 })).rejects.toThrow(
      'mediaId is required',
    )
    expect(find).not.toHaveBeenCalled()
  })
})

function createOwnedReq(options?: {
  media?: { id: number } | null | number
  onFind?: () => { docs: Array<Record<string, unknown>> }
}) {
  const owned = {
    id: 9,
    media: options?.media === undefined ? 5 : options.media,
    profile: 22,
    rating: 6,
  }
  const find = vi.fn(async () => {
    if (options?.onFind) {
      return options.onFind()
    }

    return { docs: [owned] }
  })
  const create = vi.fn()
  const update = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    id: 9,
    ...data,
  }))
  const req = {
    payload: {
      create,
      find,
      update,
    },
  } as unknown as PayloadRequest

  return { create, find, req, update }
}

describe('updateOwnedProfileReview', () => {
  beforeEach(() => {
    vi.mocked(runInPayloadTransaction).mockClear()
    vi.mocked(withLibraryItemCreateLock).mockClear()
  })

  it('updates that review id and leaves an omitted body out of the write', async () => {
    const { create, find, req, update } = createOwnedReq()

    const review = await updateOwnedProfileReview(req, {
      profileId: 22,
      rating: 9,
      reviewId: 9,
    })

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reviews',
        overrideAccess: true,
        req,
        where: {
          and: [{ id: { equals: 9 } }, { profile: { equals: 22 } }],
        },
      }),
    )
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reviews',
        data: { rating: 9 },
        depth: 0,
        id: 9,
        overrideAccess: true,
        req,
      }),
    )
    expect(create).not.toHaveBeenCalled()
    expect(withLibraryItemCreateLock).toHaveBeenCalledWith(req, 22, 5, expect.any(Function))
    expect(review).toMatchObject({ id: 9, rating: 9 })
  })

  it('keeps the stored rating when the patch omits it and clears a blank body', async () => {
    const { req, update } = createOwnedReq()

    await updateOwnedProfileReview(req, {
      body: '   ',
      profileId: 22,
      reviewId: 9,
    })

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { body: null, rating: 6 },
        id: 9,
      }),
    )
  })

  it('locks the populated media id', async () => {
    const { req } = createOwnedReq({ media: { id: 12 } })

    await updateOwnedProfileReview(req, {
      profileId: 22,
      rating: 8,
      reviewId: 9,
    })

    expect(withLibraryItemCreateLock).toHaveBeenCalledWith(req, 22, 12, expect.any(Function))
  })

  it('returns null and does not insert when the owned row is already gone', async () => {
    const { create, req, update } = createOwnedReq({
      onFind: () => ({ docs: [] }),
    })

    const review = await updateOwnedProfileReview(req, {
      profileId: 22,
      rating: 8,
      reviewId: 9,
    })

    expect(review).toBeNull()
    expect(update).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
    expect(withLibraryItemCreateLock).not.toHaveBeenCalled()
  })

  it('returns null and does not insert when the row disappears before the update', async () => {
    let reads = 0
    const { create, req, update } = createOwnedReq({
      onFind: () => {
        reads += 1

        if (reads === 1) {
          return { docs: [{ id: 9, media: 5, profile: 22, rating: 6 }] }
        }

        return { docs: [] }
      },
    })

    const review = await updateOwnedProfileReview(req, {
      profileId: 22,
      rating: 8,
      reviewId: 9,
    })

    expect(review).toBeNull()
    expect(update).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
    expect(withLibraryItemCreateLock).toHaveBeenCalledOnce()
  })
})
