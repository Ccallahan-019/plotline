import type { Review } from '@plotline/payload-types'

import { APIError, type PayloadRequest } from 'payload'

import { assertReviewRating } from '../collections/reviews/hooks/validateRating'
import { parseId } from './helpers'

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

export type ParsedProfileReviewPatch = {
  body?: null | string
  containsSpoilers?: boolean
  rating?: number
  visibility?: Review['visibility']
}

export type ParsedProfileReviewUpsert = {
  body?: null | string
  containsSpoilers?: boolean
  mediaId: number
  rating: number
  visibility?: Review['visibility']
  watchedAt?: null | string
}

/**
 * Reads a partial update for one owned review.
 *
 * At least one of rating, body, spoiler flag, or visibility is required. A field
 * that is absent stays off the result so the upsert does not change it.
 *
 * @param body - Parsed JSON body
 * @returns Fields to merge onto the existing review, or a 400 response
 */
export function parseProfileReviewPatch(body: unknown): ParsedProfileReviewPatch | Response {
  if (!isRecord(body)) {
    return Response.json({ error: 'Request body must be an object' }, { status: 400 })
  }

  const unknownField = unknownFieldResponse(
    body,
    PATCH_FIELDS,
    'Only rating, body, containsSpoilers, and visibility can be updated',
  )

  if (unknownField) {
    return unknownField
  }

  if (Object.keys(body).length === 0) {
    return Response.json(
      { error: 'At least one of rating, body, containsSpoilers, or visibility is required' },
      { status: 400 },
    )
  }

  const rating = readRating(body, false)

  if (rating instanceof Response) {
    return rating
  }

  const reviewBody = readBody(body)

  if (reviewBody instanceof Response) {
    return reviewBody
  }

  const containsSpoilers = readContainsSpoilers(body)

  if (containsSpoilers instanceof Response) {
    return containsSpoilers
  }

  const visibility = readVisibility(body)

  if (visibility instanceof Response) {
    return visibility
  }

  return {
    ...(rating !== undefined ? { rating } : {}),
    ...(reviewBody !== undefined ? { body: reviewBody } : {}),
    ...(containsSpoilers !== undefined ? { containsSpoilers } : {}),
    ...(visibility !== undefined ? { visibility } : {}),
  }
}

/**
 * Reads a profile-review upsert body.
 *
 * `mediaId` and `rating` are required. Optional review fields are present on the
 * result only when the client sent them, including an explicit null body.
 *
 * @param body - Parsed JSON body
 * @returns Fields to pass to `upsertProfileReview`, or a 400 response
 */
export function parseUpsertProfileReviewBody(body: unknown): ParsedProfileReviewUpsert | Response {
  if (!isRecord(body)) {
    return Response.json({ error: 'Request body must be an object' }, { status: 400 })
  }

  const unknownField = unknownFieldResponse(
    body,
    UPSERT_FIELDS,
    'Only mediaId, rating, body, containsSpoilers, visibility, and watchedAt can be set',
  )

  if (unknownField) {
    return unknownField
  }

  const mediaId = readPositiveId(body.mediaId)

  if (mediaId === null) {
    return Response.json({ error: 'mediaId is required' }, { status: 400 })
  }

  const rating = readRating(body, true)

  if (rating instanceof Response) {
    return rating
  }

  if (rating === undefined) {
    return Response.json({ error: 'Rating is required' }, { status: 400 })
  }

  const reviewBody = readBody(body)

  if (reviewBody instanceof Response) {
    return reviewBody
  }

  const containsSpoilers = readContainsSpoilers(body)

  if (containsSpoilers instanceof Response) {
    return containsSpoilers
  }

  const visibility = readVisibility(body)

  if (visibility instanceof Response) {
    return visibility
  }

  const watchedAt = readWatchedAt(body)

  if (watchedAt instanceof Response) {
    return watchedAt
  }

  return {
    mediaId,
    rating,
    ...(reviewBody !== undefined ? { body: reviewBody } : {}),
    ...(containsSpoilers !== undefined ? { containsSpoilers } : {}),
    ...(visibility !== undefined ? { visibility } : {}),
    ...(watchedAt !== undefined ? { watchedAt } : {}),
  }
}

/**
 * Turns a review-write `APIError` into the endpoint JSON body.
 *
 * Any other error stays null so the caller can rethrow it.
 *
 * @param error - Failure from a profile-review helper
 * @returns A response with the error status, or null when `error` is not an `APIError`
 */
export function profileReviewErrorResponse(error: unknown): null | Response {
  if (error instanceof APIError) {
    return Response.json({ error: error.message }, { status: error.status || 400 })
  }

  return null
}

/**
 * Reads the `:id` param of a `/reviews/profile/:id` route.
 *
 * @param req - Payload request carrying `routeParams`
 * @returns A positive integer id, or null when it is missing, zero, fractional, or non-numeric
 */
export function readReviewRouteId(req: PayloadRequest): null | number {
  return readPositiveId(req.routeParams?.id)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isReviewVisibility(value: unknown): value is Review['visibility'] {
  return REVIEW_VISIBILITIES.some((visibility) => visibility === value)
}

function readBody(record: Record<string, unknown>): null | Response | string | undefined {
  if (!('body' in record)) {
    return undefined
  }

  const { body } = record

  if (body !== null && typeof body !== 'string') {
    return Response.json({ error: 'body must be a string or null' }, { status: 400 })
  }

  return body
}

function readContainsSpoilers(record: Record<string, unknown>): boolean | Response | undefined {
  if (!('containsSpoilers' in record)) {
    return undefined
  }

  const { containsSpoilers } = record

  if (typeof containsSpoilers !== 'boolean') {
    return Response.json({ error: 'containsSpoilers must be a boolean' }, { status: 400 })
  }

  return containsSpoilers
}

function readPositiveId(value: unknown): null | number {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return null
  }

  const parsed = parseId(value)

  if (parsed == null || !Number.isInteger(parsed) || parsed < 1) {
    return null
  }

  return parsed
}

function readRating(
  record: Record<string, unknown>,
  required: boolean,
): number | Response | undefined {
  if (!('rating' in record)) {
    if (!required) {
      return undefined
    }

    return Response.json({ error: 'Rating is required' }, { status: 400 })
  }

  const { rating } = record

  if (typeof rating !== 'number' || !Number.isFinite(rating)) {
    return Response.json({ error: 'Rating is required' }, { status: 400 })
  }

  try {
    assertReviewRating(rating)
  } catch (error) {
    const response = profileReviewErrorResponse(error)

    if (response) {
      return response
    }

    throw error
  }

  return rating
}

function readVisibility(
  record: Record<string, unknown>,
): Response | Review['visibility'] | undefined {
  if (!('visibility' in record)) {
    return undefined
  }

  const { visibility } = record

  if (!isReviewVisibility(visibility)) {
    return Response.json(
      { error: 'visibility must be private, friends, or public' },
      { status: 400 },
    )
  }

  return visibility
}

function readWatchedAt(record: Record<string, unknown>): null | Response | string | undefined {
  if (!('watchedAt' in record)) {
    return undefined
  }

  const { watchedAt } = record

  if (watchedAt === null) {
    return null
  }

  if (typeof watchedAt !== 'string') {
    return Response.json({ error: 'watchedAt must be a date or null' }, { status: 400 })
  }

  const trimmed = watchedAt.trim()

  if (trimmed.length === 0) {
    return null
  }

  if (Number.isNaN(Date.parse(trimmed))) {
    return Response.json({ error: 'watchedAt must be a date or null' }, { status: 400 })
  }

  return trimmed
}

function unknownFieldResponse(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  message: string,
): null | Response {
  if (Object.keys(record).some((key) => !allowed.has(key))) {
    return Response.json({ error: message }, { status: 400 })
  }

  return null
}
