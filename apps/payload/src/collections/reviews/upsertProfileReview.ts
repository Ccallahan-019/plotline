import type { Review } from '@plotline/payload-types'

import { APIError, type PayloadRequest } from 'payload'

import { getRelationId } from '../../utilities/relations'
import { runInPayloadTransaction } from '../../utilities/runInPayloadTransaction'
import { withLibraryItemCreateLock } from '../watch-events/utils/withLibraryItemRowLock'
import { assertReviewRating } from './hooks/validateRating'

export type UpdateOwnedProfileReviewInput = {
  body?: null | string
  containsSpoilers?: boolean
  profileId: number
  rating?: number
  reviewId: number
  visibility?: Review['visibility']
}

export type UpsertProfileReviewInput = {
  body?: null | string
  containsSpoilers?: boolean
  mediaId: number
  profileId: number
  rating: number
  visibility?: Review['visibility']
  watchedAt?: null | string
}

type ProfileReviewFields = {
  body?: null | string
  containsSpoilers?: boolean
  rating: number
  visibility?: Review['visibility']
  watchedAt?: null | string
}

/**
 * Updates one owned review by id.
 *
 * The id is re-read inside the transaction and the `(profile, media)` lock.
 * A missing or unowned id returns null. This path does not insert a row, so a
 * review deleted after the request started stays deleted. An omitted rating
 * keeps the stored score. Body, spoiler, and visibility follow the upsert
 * omit-or-set rule.
 *
 * @param req - Payload request the read and update run on
 * @param input - Profile, review id, and the fields to change
 * @returns The updated review, or null when that owned row is gone
 * @throws {APIError} When the rating is not a 0.5–10 half step, an id is invalid, or the row has no media
 */
export async function updateOwnedProfileReview(
  req: PayloadRequest,
  input: UpdateOwnedProfileReviewInput,
): Promise<null | Review> {
  const { profileId, rating, reviewId } = input

  assertPositiveId(profileId, 'profileId is required')
  assertPositiveId(reviewId, 'Review id is required')

  if (rating !== undefined) {
    assertStoredRating(rating)
  }

  return runInPayloadTransaction(req, async () => {
    const existing = await findOwnedReview(req, profileId, reviewId)

    if (!existing) {
      return null
    }

    const mediaId = mediaIdFromRelation(existing.media)

    if (mediaId === null) {
      throw new APIError('Review media is missing', 400)
    }

    return withLibraryItemCreateLock(req, profileId, mediaId, async () => {
      const current = await findOwnedReview(req, profileId, reviewId)

      if (!current) {
        return null
      }

      const nextRating = rating ?? current.rating

      assertStoredRating(nextRating)

      return req.payload.update({
        collection: 'reviews',
        data: reviewFields({
          body: input.body,
          containsSpoilers: input.containsSpoilers,
          mediaId,
          profileId,
          rating: nextRating,
          visibility: input.visibility,
        }),
        depth: 0,
        id: current.id,
        overrideAccess: true,
        req,
      })
    })
  })
}

/**
 * Creates or updates one profile's review for a media row.
 *
 * Rating is required. `assertReviewRating` runs before the write, and the
 * reviews collection hook runs it again on create and update. Leave `body` out
 * to keep stored text. Null, empty, or whitespace-only text stores `null`.
 * `containsSpoilers` and `watchedAt` follow that same omit-or-set rule.
 * Omitted `visibility` stays as stored on update. A new row is private.
 *
 * The read and write use `overrideAccess` and stay limited to `input.profileId`.
 * They take the `(profile, media)` advisory lock inside a transaction so two
 * upserts cannot both insert the unique row. A caller that already has a
 * transaction keeps this write on it until that transaction commits.
 *
 * @param req - Payload request the read and write run on
 * @param input - Profile, media, rating, and any review fields to set
 * @returns The created or updated review
 * @throws {APIError} When the rating is missing or not a 0.5–10 half step, or an id is not a positive integer
 */
export async function upsertProfileReview(
  req: PayloadRequest,
  input: UpsertProfileReviewInput,
): Promise<Review> {
  const { mediaId, profileId, rating } = input

  assertPositiveId(profileId, 'profileId is required')
  assertPositiveId(mediaId, 'mediaId is required')

  if (typeof rating !== 'number' || !Number.isFinite(rating)) {
    throw new APIError('Rating is required', 400)
  }

  assertReviewRating(rating)

  return runInPayloadTransaction(req, () =>
    withLibraryItemCreateLock(req, profileId, mediaId, () => writeProfileReview(req, input)),
  )
}

/**
 * Rejects an id that cannot be a Payload row.
 *
 * @param value - Candidate id
 * @param message - Error shown when the id is missing or not a positive integer
 * @throws {APIError} When `value` is not a positive integer
 */
function assertPositiveId(value: number, message: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new APIError(message, 400)
  }
}

/**
 * Rejects a score the reviews hook would reject.
 *
 * @param rating - Candidate stored score
 * @throws {APIError} When `rating` is missing or not a 0.5–10 half step
 */
function assertStoredRating(rating: number): void {
  if (typeof rating !== 'number' || !Number.isFinite(rating)) {
    throw new APIError('Rating is required', 400)
  }

  assertReviewRating(rating)
}

/**
 * Loads one review when its id belongs to this profile.
 *
 * @param req - Payload request inside the open transaction
 * @param profileId - Profile the review must belong to
 * @param reviewId - Review row to load
 * @returns That review, or `undefined` when it is missing or owned by someone else
 */
async function findOwnedReview(
  req: PayloadRequest,
  profileId: number,
  reviewId: number,
): Promise<Review | undefined> {
  const existing = await req.payload.find({
    collection: 'reviews',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      and: [{ id: { equals: reviewId } }, { profile: { equals: profileId } }],
    },
  })

  return existing.docs[0]
}

/**
 * Loads the review for this profile and media, if one exists.
 *
 * `overrideAccess` skips collection access. The `where` clause is what limits
 * the row to the service profile.
 *
 * @param req - Payload request inside the open transaction
 * @param profileId - Profile that owns the review
 * @param mediaId - Media the review is about
 * @returns The existing review, or `undefined` when this pair has none
 */
async function findProfileReview(
  req: PayloadRequest,
  profileId: number,
  mediaId: number,
): Promise<Review | undefined> {
  const existing = await req.payload.find({
    collection: 'reviews',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      and: [{ profile: { equals: profileId } }, { media: { equals: mediaId } }],
    },
  })

  return existing.docs[0]
}

// Relationship ids arrive as a number at depth 0 and as `{ id }` when populated.
function mediaIdFromRelation(media: Review['media']): null | number {
  const relationId = getRelationId(media)

  if (typeof relationId === 'number' && Number.isInteger(relationId) && relationId >= 1) {
    return relationId
  }

  if (typeof relationId === 'string') {
    const parsed = Number(relationId)

    if (Number.isInteger(parsed) && parsed >= 1) {
      return parsed
    }
  }

  return null
}

// `undefined` keeps the stored body. Null and blank text clear it.
function reviewBodyForWrite(body: null | string | undefined): null | string | undefined {
  if (body === undefined) {
    return undefined
  }

  const trimmed = body?.trim() ?? ''

  return trimmed.length === 0 ? null : trimmed
}

/**
 * Fields to send on create or update.
 *
 * Rating is always included. Each optional field is included only when the
 * caller sent it, so an update does not wipe text, visibility, or the watched date.
 *
 * @param input - Validated upsert input
 * @returns The partial review document to write
 */
function reviewFields(input: UpsertProfileReviewInput): ProfileReviewFields {
  const { body, containsSpoilers, rating, visibility, watchedAt } = input
  const bodyWrite = reviewBodyForWrite(body)
  const watchedAtWrite = watchedAtForWrite(watchedAt)

  return {
    rating,
    ...(bodyWrite !== undefined ? { body: bodyWrite } : {}),
    ...(containsSpoilers !== undefined ? { containsSpoilers } : {}),
    ...(visibility !== undefined ? { visibility } : {}),
    ...(watchedAtWrite !== undefined ? { watchedAt: watchedAtWrite } : {}),
  }
}

// `undefined` keeps the stored watched date. Null and blank text clear it.
function watchedAtForWrite(watchedAt: null | string | undefined): null | string | undefined {
  if (watchedAt === undefined) {
    return undefined
  }

  if (watchedAt === null) {
    return null
  }

  const trimmed = watchedAt.trim()

  return trimmed.length === 0 ? null : trimmed
}

/**
 * Inserts or updates the profile's row for this media id.
 *
 * Runs only while the `(profile, media)` lock is held. The update writes the
 * rating and the optional fields that were sent, so the profile and media
 * relations stay on the row that was found.
 *
 * @param req - Payload request inside the open transaction
 * @param input - Validated profile, media, rating, and fields to set
 * @returns The created or updated review
 */
async function writeProfileReview(
  req: PayloadRequest,
  input: UpsertProfileReviewInput,
): Promise<Review> {
  const { mediaId, profileId, visibility } = input
  const existing = await findProfileReview(req, profileId, mediaId)
  const fields = reviewFields(input)

  if (existing) {
    return req.payload.update({
      collection: 'reviews',
      data: fields,
      depth: 0,
      id: existing.id,
      overrideAccess: true,
      req,
    })
  }

  return req.payload.create({
    collection: 'reviews',
    data: {
      ...fields,
      media: mediaId,
      profile: profileId,
      visibility: visibility ?? 'private',
    },
    depth: 0,
    overrideAccess: true,
    req,
  })
}
