import { describe, expect, it } from 'vitest'

import {
  parseReviewRouteId,
  parseUpdateReviewBody,
  parseUpsertReviewBody,
} from '../parse-review-write'
import { STORED_RATING_ERROR } from '../stored-rating'

describe('parseUpsertReviewBody', () => {
  it('requires a media id and a half-step rating, and omits a body that was not sent', () => {
    expect(parseUpsertReviewBody({ mediaId: 4, rating: 8 })).toEqual({
      ok: true,
      value: { mediaId: 4, rating: 8 },
    })
    expect(parseUpsertReviewBody({ rating: 8 })).toEqual({
      error: 'mediaId is required',
      ok: false,
    })
    expect(parseUpsertReviewBody({ mediaId: 4 })).toEqual({
      error: 'Rating is required',
      ok: false,
    })
    expect(parseUpsertReviewBody({ mediaId: 4, rating: 7.2 })).toEqual({
      error: STORED_RATING_ERROR,
      ok: false,
    })
    expect(parseUpsertReviewBody({ mediaId: 4, rating: 0.5 })).toEqual({
      ok: true,
      value: { mediaId: 4, rating: 0.5 },
    })
    expect(parseUpsertReviewBody({ mediaId: 4, rating: 10 })).toEqual({
      ok: true,
      value: { mediaId: 4, rating: 10 },
    })
  })

  it('keeps an explicit null body and clears a blank watched date', () => {
    expect(
      parseUpsertReviewBody({
        body: null,
        containsSpoilers: true,
        mediaId: 4,
        rating: 9,
        visibility: 'public',
        watchedAt: '  ',
      }),
    ).toEqual({
      ok: true,
      value: {
        body: null,
        containsSpoilers: true,
        mediaId: 4,
        rating: 9,
        visibility: 'public',
        watchedAt: null,
      },
    })
  })

  it('rejects a field the upsert route does not accept', () => {
    expect(parseUpsertReviewBody({ mediaId: 4, rating: 8, title: 'Nope' })).toEqual({
      error: 'Only mediaId, rating, body, containsSpoilers, visibility, and watchedAt can be set',
      ok: false,
    })
    expect(parseUpsertReviewBody([])).toEqual({
      error: 'Request body must be an object',
      ok: false,
    })
  })
})

describe('parseUpdateReviewBody', () => {
  it('requires one patch field and leaves the others unset', () => {
    expect(parseUpdateReviewBody({ rating: 7 })).toEqual({
      ok: true,
      value: { rating: 7 },
    })
    expect(parseUpdateReviewBody({})).toEqual({
      error: 'At least one of rating, body, containsSpoilers, or visibility is required',
      ok: false,
    })
  })

  it('rejects watchedAt because a patch cannot change the watched date', () => {
    expect(parseUpdateReviewBody({ watchedAt: '2026-01-01' })).toEqual({
      error: 'Only rating, body, containsSpoilers, and visibility can be updated',
      ok: false,
    })
  })

  it('accepts a cleared body, a spoiler flag, and friends visibility', () => {
    expect(
      parseUpdateReviewBody({
        body: '',
        containsSpoilers: false,
        visibility: 'friends',
      }),
    ).toEqual({
      ok: true,
      value: { body: '', containsSpoilers: false, visibility: 'friends' },
    })
  })
})

describe('parseReviewRouteId', () => {
  it('accepts a positive integer and rejects anything else', () => {
    expect(parseReviewRouteId('12')).toEqual({ ok: true, value: 12 })
    expect(parseReviewRouteId('0')).toEqual({ error: 'Review id is required', ok: false })
    expect(parseReviewRouteId('1.5')).toEqual({ error: 'Review id is required', ok: false })
    expect(parseReviewRouteId('nope')).toEqual({ error: 'Review id is required', ok: false })
  })
})
