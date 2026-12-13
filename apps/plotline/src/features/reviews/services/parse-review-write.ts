import type { Review } from '@plotline/payload-types'

import { isStoredRating, STORED_RATING_ERROR } from './stored-rating'

const PATCH_FIELDS = new Set(['body', 'containsSpoilers', 'rating', 'visibility'])

const REVIEW_VISIBILITIES = ['friends', 'private', 'public'] as const

const UPSERT_FIELDS = new Set([
  'body',
  'containsSpoilers',
  'mediaId',
  'rating',
  'visibility',
  'watchedAt',
])

export type DeleteReviewResult = {
  id: number
}

export type ReviewWriteParseResult<T> = { error: string; ok: false } | { ok: true; value: T }

export type ReviewWriteResult = {
  review: Review
}

/** Fields a `PATCH /api/reviews/:id` body may set. Absent fields stay unchanged. */
export type UpdateReviewBody = {
  body?: null | string
  containsSpoilers?: boolean
  rating?: number
  visibility?: Review['visibility']
}

/** A patch plus the review id from the route. */
export type UpdateReviewInput = {
  reviewId: number
} & UpdateReviewBody

/**
 * A `PUT /api/reviews` body.
 *
 * `mediaId` and `rating` are required. Leave `body` out to keep stored text.
 * Null or blank text clears it.
 */
export type UpsertReviewInput = {
  body?: null | string
  containsSpoilers?: boolean
  mediaId: number
  rating: number
  visibility?: Review['visibility']
  watchedAt?: null | string
}

type ParsedField<T> = { error: string } | { value: T }

/**
 * Reads a review id from a BFF path segment.
 *
 * @param value - `id` route param
 * @returns The positive integer id, or an error when it is missing or not an integer
 */
export function parseReviewRouteId(value: string): ReviewWriteParseResult<number> {
  if (!/^\d+$/.test(value)) {
    return { error: 'Review id is required', ok: false }
  }

  const reviewId = Number(value)

  if (!Number.isSafeInteger(reviewId) || reviewId < 1) {
    return { error: 'Review id is required', ok: false }
  }

  return { ok: true, value: reviewId }
}

/**
 * Reads a partial update for one owned review.
 *
 * At least one of rating, body, spoiler flag, or visibility is required. A field
 * that is absent stays off the result so the update does not change it. `watchedAt`
 * is not a patch field.
 *
 * @param body - Parsed JSON body
 * @returns Fields to merge onto the existing review, or a message for a 400 response
 */
export function parseUpdateReviewBody(body: unknown): ReviewWriteParseResult<UpdateReviewBody> {
  if (!isRecord(body)) {
    return { error: 'Request body must be an object', ok: false }
  }

  const unknownField = unknownFieldError(
    body,
    PATCH_FIELDS,
    'Only rating, body, containsSpoilers, and visibility can be updated',
  )

  if (unknownField) {
    return { error: unknownField, ok: false }
  }

  if (Object.keys(body).length === 0) {
    return {
      error: 'At least one of rating, body, containsSpoilers, or visibility is required',
      ok: false,
    }
  }

  const rating = readRating(body, false)

  if ('error' in rating) {
    return { error: rating.error, ok: false }
  }

  const reviewBody = readBody(body)

  if ('error' in reviewBody) {
    return { error: reviewBody.error, ok: false }
  }

  const containsSpoilers = readContainsSpoilers(body)

  if ('error' in containsSpoilers) {
    return { error: containsSpoilers.error, ok: false }
  }

  const visibility = readVisibility(body)

  if ('error' in visibility) {
    return { error: visibility.error, ok: false }
  }

  return {
    ok: true,
    value: {
      ...(rating.value !== undefined ? { rating: rating.value } : {}),
      ...(reviewBody.value !== undefined ? { body: reviewBody.value } : {}),
      ...(containsSpoilers.value !== undefined ? { containsSpoilers: containsSpoilers.value } : {}),
      ...(visibility.value !== undefined ? { visibility: visibility.value } : {}),
    },
  }
}

/**
 * Reads a profile-review upsert body.
 *
 * `mediaId` and `rating` are required. Optional review fields are present on the
 * result only when the client sent them, including an explicit null body. A blank
 * `watchedAt` is stored as null.
 *
 * @param body - Parsed JSON body
 * @returns Fields to forward to Payload, or a message for a 400 response
 */
export function parseUpsertReviewBody(body: unknown): ReviewWriteParseResult<UpsertReviewInput> {
  if (!isRecord(body)) {
    return { error: 'Request body must be an object', ok: false }
  }

  const unknownField = unknownFieldError(
    body,
    UPSERT_FIELDS,
    'Only mediaId, rating, body, containsSpoilers, visibility, and watchedAt can be set',
  )

  if (unknownField) {
    return { error: unknownField, ok: false }
  }

  const mediaId = readPositiveId(body.mediaId)

  if (mediaId === null) {
    return { error: 'mediaId is required', ok: false }
  }

  const rating = readRating(body, true)

  if ('error' in rating) {
    return { error: rating.error, ok: false }
  }

  if (rating.value === undefined) {
    return { error: 'Rating is required', ok: false }
  }

  const reviewBody = readBody(body)

  if ('error' in reviewBody) {
    return { error: reviewBody.error, ok: false }
  }

  const containsSpoilers = readContainsSpoilers(body)

  if ('error' in containsSpoilers) {
    return { error: containsSpoilers.error, ok: false }
  }

  const visibility = readVisibility(body)

  if ('error' in visibility) {
    return { error: visibility.error, ok: false }
  }

  const watchedAt = readWatchedAt(body)

  if ('error' in watchedAt) {
    return { error: watchedAt.error, ok: false }
  }

  return {
    ok: true,
    value: {
      mediaId,
      rating: rating.value,
      ...(reviewBody.value !== undefined ? { body: reviewBody.value } : {}),
      ...(containsSpoilers.value !== undefined ? { containsSpoilers: containsSpoilers.value } : {}),
      ...(visibility.value !== undefined ? { visibility: visibility.value } : {}),
      ...(watchedAt.value !== undefined ? { watchedAt: watchedAt.value } : {}),
    },
  }
}

// True when `value` is a plain object.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// True when `value` is private, friends, or public.
function isReviewVisibility(value: unknown): value is Review['visibility'] {
  return REVIEW_VISIBILITIES.some((visibility) => visibility === value)
}

// The body when the client sent one, including null. Absent stays unset.
function readBody(record: Record<string, unknown>): ParsedField<null | string | undefined> {
  if (!('body' in record)) {
    return { value: undefined }
  }

  const { body } = record

  if (body !== null && typeof body !== 'string') {
    return { error: 'body must be a string or null' }
  }

  return { value: body }
}

// The spoiler flag when the client sent a boolean.
function readContainsSpoilers(record: Record<string, unknown>): ParsedField<boolean | undefined> {
  if (!('containsSpoilers' in record)) {
    return { value: undefined }
  }

  const { containsSpoilers } = record

  if (typeof containsSpoilers !== 'boolean') {
    return { error: 'containsSpoilers must be a boolean' }
  }

  return { value: containsSpoilers }
}

// A positive integer id, or null when the value cannot be a Payload row.
function readPositiveId(value: unknown): null | number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    return null
  }

  if (!Number.isSafeInteger(value)) {
    return null
  }

  return value
}

// A stored half step. A required rating rejects a missing or non-numeric value.
function readRating(
  record: Record<string, unknown>,
  required: boolean,
): ParsedField<number | undefined> {
  if (!('rating' in record)) {
    if (!required) {
      return { value: undefined }
    }

    return { error: 'Rating is required' }
  }

  const { rating } = record

  if (typeof rating !== 'number' || !Number.isFinite(rating)) {
    return { error: 'Rating is required' }
  }

  if (!isStoredRating(rating)) {
    return { error: STORED_RATING_ERROR }
  }

  return { value: rating }
}

// A review visibility, or an error when the value is not private, friends, or public.
function readVisibility(
  record: Record<string, unknown>,
): ParsedField<Review['visibility'] | undefined> {
  if (!('visibility' in record)) {
    return { value: undefined }
  }

  const { visibility } = record

  if (!isReviewVisibility(visibility)) {
    return { error: 'visibility must be private, friends, or public' }
  }

  return { value: visibility }
}

// A watched date. Blank text clears it. Absent stays unset.
function readWatchedAt(record: Record<string, unknown>): ParsedField<null | string | undefined> {
  if (!('watchedAt' in record)) {
    return { value: undefined }
  }

  const { watchedAt } = record

  if (watchedAt === null) {
    return { value: null }
  }

  if (typeof watchedAt !== 'string') {
    return { error: 'watchedAt must be a date or null' }
  }

  const trimmed = watchedAt.trim()

  if (trimmed.length === 0) {
    return { value: null }
  }

  if (Number.isNaN(Date.parse(trimmed))) {
    return { error: 'watchedAt must be a date or null' }
  }

  return { value: trimmed }
}

// An error message when the body includes a field this route does not accept.
function unknownFieldError(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  message: string,
): null | string {
  if (Object.keys(record).some((key) => !allowed.has(key))) {
    return message
  }

  return null
}
