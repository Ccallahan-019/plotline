import type { Media } from '@plotline/payload-types'
import type { TmdbUpsertMediaInput } from '@plotline/shared/tmdb'
import type { PayloadRequest } from 'payload'

import { lockTmdbMedia } from '../collections/watch-events/utils/withLibraryItemRowLock'
import { runInPayloadTransaction } from './runInPayloadTransaction'

export type UpsertMediaFromTmdbInput = TmdbUpsertMediaInput

/**
 * Creates or refreshes the catalog row for one TMDB title.
 *
 * The find and the write run under a `(mediaType, tmdbId)` lock, so two callers
 * adding the same new title cannot both insert it. A caller with an open
 * transaction keeps the lock until that transaction commits. Otherwise the upsert
 * commits on its own.
 *
 * @param req - Payload request the read and write run on
 * @param input - TMDB fields for the catalog row
 * @returns The created or updated media document
 */
export async function upsertMediaFromTmdb(
  req: PayloadRequest,
  input: UpsertMediaFromTmdbInput,
): Promise<Media> {
  return runInPayloadTransaction(req, async () => {
    await lockTmdbMedia(req, input.mediaType, input.tmdbId)

    // `req` keeps the read on the transaction's connection. A second pool connection
    // may not be free while other requests wait on the lock above.
    const existing = await req.payload.find({
      collection: 'media',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
      where: {
        and: [{ tmdbId: { equals: input.tmdbId } }, { mediaType: { equals: input.mediaType } }],
      },
    })

    const mediaData = {
      ...input,
      metadataSyncedAt: input.metadataSyncedAt ?? new Date().toISOString(),
    }

    if (existing.docs[0]) {
      return req.payload.update({
        collection: 'media',
        data: mediaData,
        id: existing.docs[0].id,
        overrideAccess: true,
        req,
      })
    }

    return req.payload.create({
      collection: 'media',
      data: mediaData,
      overrideAccess: true,
      req,
    })
  })
}
