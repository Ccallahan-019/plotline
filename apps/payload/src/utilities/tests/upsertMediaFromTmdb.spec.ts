import type { PayloadRequest } from 'payload'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { lockTmdbMedia } from '../../collections/watch-events/utils/withLibraryItemRowLock'
import { runInPayloadTransaction } from '../runInPayloadTransaction'
import { upsertMediaFromTmdb } from '../upsertMediaFromTmdb'

vi.mock('../../collections/watch-events/utils/withLibraryItemRowLock', () => ({
  lockTmdbMedia: vi.fn(async () => undefined),
}))

vi.mock('../runInPayloadTransaction', () => ({
  runInPayloadTransaction: vi.fn(async (_req: unknown, fn: () => Promise<unknown>) => fn()),
}))

const input = { mediaType: 'movie' as const, title: 'Arrival', tmdbId: 329865 }

function createReq(existingId?: number) {
  const create = vi.fn(async () => ({ id: 9 }))
  const find = vi.fn(async () => ({ docs: existingId == null ? [] : [{ id: existingId }] }))
  const update = vi.fn(async () => ({ id: existingId }))
  const req = { payload: { create, find, update } } as unknown as PayloadRequest

  return { create, find, req, update }
}

describe('upsertMediaFromTmdb', () => {
  beforeEach(() => {
    vi.mocked(lockTmdbMedia).mockClear()
    vi.mocked(runInPayloadTransaction).mockClear()
  })

  it('locks the title inside a transaction before looking it up', async () => {
    const { create, find, req } = createReq()

    await upsertMediaFromTmdb(req, input)

    expect(runInPayloadTransaction).toHaveBeenCalledOnce()
    expect(lockTmdbMedia).toHaveBeenCalledWith(req, 'movie', 329865)
    expect(vi.mocked(lockTmdbMedia).mock.invocationCallOrder[0]).toBeLessThan(
      find.mock.invocationCallOrder[0] ?? 0,
    )
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ req }))
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ collection: 'media', req }))
  })

  it('updates the row it finds instead of creating another', async () => {
    const { create, req, update } = createReq(4)

    await upsertMediaFromTmdb(req, input)

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ id: 4, req }))
    expect(create).not.toHaveBeenCalled()
  })
})
