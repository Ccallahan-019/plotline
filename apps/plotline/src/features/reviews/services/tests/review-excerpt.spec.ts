import { describe, expect, it } from 'vitest'

import { hasWrittenBody, REVIEW_EXCERPT_MAX_LENGTH, reviewExcerpt } from '../review-excerpt'

describe('hasWrittenBody', () => {
  it('is true only when the trimmed body has text', () => {
    expect(hasWrittenBody('A quiet film.')).toBe(true)
    expect(hasWrittenBody('  still written  ')).toBe(true)
    expect(hasWrittenBody('')).toBe(false)
    expect(hasWrittenBody('   \n\t  ')).toBe(false)
    expect(hasWrittenBody(null)).toBe(false)
    expect(hasWrittenBody(undefined)).toBe(false)
  })
})

describe('reviewExcerpt', () => {
  it('is empty when the body is missing or only whitespace', () => {
    expect(reviewExcerpt({ body: null })).toEqual({ status: 'empty' })
    expect(reviewExcerpt({ body: undefined })).toEqual({ status: 'empty' })
    expect(reviewExcerpt({ body: '  \n  ', containsSpoilers: true })).toEqual({ status: 'empty' })
  })

  it('returns a trimmed single line when the body fits', () => {
    expect(reviewExcerpt({ body: '  Hello   world  ' })).toEqual({
      status: 'visible',
      text: 'Hello world',
    })
    expect(reviewExcerpt({ body: 'Line one\n\nLine two' })).toEqual({
      status: 'visible',
      text: 'Line one Line two',
    })
  })

  it('keeps a whole word that already fits before the ellipsis', () => {
    expect(reviewExcerpt({ body: 'ab cd ef', maxLength: 6 })).toEqual({
      status: 'visible',
      text: 'ab cd…',
    })
  })

  it('clamps a long body on a word boundary and hard-cuts a word that does not fit', () => {
    expect(reviewExcerpt({ body: 'Hello world', maxLength: 8 })).toEqual({
      status: 'visible',
      text: 'Hello…',
    })
    expect(reviewExcerpt({ body: 'Supercalifragilistic', maxLength: 8 })).toEqual({
      status: 'visible',
      text: 'Superca…',
    })
    expect(reviewExcerpt({ body: 'Hello', maxLength: 1 })).toEqual({
      status: 'visible',
      text: '…',
    })
  })

  it('keeps a body at the card length and clamps one character past it', () => {
    const fitted = 'a'.repeat(REVIEW_EXCERPT_MAX_LENGTH)
    const longer = 'a'.repeat(REVIEW_EXCERPT_MAX_LENGTH + 1)

    expect(reviewExcerpt({ body: fitted })).toEqual({ status: 'visible', text: fitted })
    expect(reviewExcerpt({ body: longer })).toEqual({
      status: 'visible',
      text: `${'a'.repeat(REVIEW_EXCERPT_MAX_LENGTH - 1)}…`,
    })
  })

  it('hides a spoiler excerpt until it is revealed', () => {
    const body = 'The ending names the culprit.'

    expect(reviewExcerpt({ body, containsSpoilers: true })).toEqual({ status: 'hidden' })
    expect(reviewExcerpt({ body, containsSpoilers: true, revealed: false })).toEqual({
      status: 'hidden',
    })
    expect(JSON.stringify(reviewExcerpt({ body, containsSpoilers: true }))).not.toContain('culprit')
    expect(reviewExcerpt({ body, containsSpoilers: true, revealed: true })).toEqual({
      status: 'visible',
      text: body,
    })
  })

  it('shows a non-spoiler body without a reveal', () => {
    expect(
      reviewExcerpt({ body: 'No twist here.', containsSpoilers: false, revealed: false }),
    ).toEqual({
      status: 'visible',
      text: 'No twist here.',
    })
  })

  it('clamps a revealed spoiler the same way as any other body', () => {
    expect(
      reviewExcerpt({
        body: 'Hello world',
        containsSpoilers: true,
        maxLength: 8,
        revealed: true,
      }),
    ).toEqual({
      status: 'visible',
      text: 'Hello…',
    })
  })
})
