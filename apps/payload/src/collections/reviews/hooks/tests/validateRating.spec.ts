import type { CollectionBeforeValidateHook } from 'payload'

import { APIError } from 'payload'
import { describe, expect, it } from 'vitest'

import { validateRating } from '../validateRating'

function run(data: unknown) {
  return validateRating({
    data,
  } as Parameters<CollectionBeforeValidateHook>[0])
}

describe('validateRating', () => {
  it('accepts every half step from 0.5 through 10', () => {
    for (let step = 1; step <= 20; step += 1) {
      const rating = step / 2
      const data = { rating }

      expect(run(data), `rating ${rating}`).toBe(data)
    }
  })

  it('keeps the rest of a valid write', () => {
    const data = { body: 'kept', rating: 8 }

    expect(run(data)).toBe(data)
  })

  it('rejects scores outside 0.5–10 and off the half step', () => {
    for (const rating of [0, 0.4, 0.7, 10.5, 11, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => run({ rating }), `rating ${rating}`).toThrow(APIError)
      expect(() => run({ rating }), `rating ${rating}`).toThrow(
        'Rating must be between 0.5 and 10 in 0.5 increments',
      )
    }
  })

  it('leaves a write without a numeric rating unchanged', () => {
    const missing = { body: 'note' }
    const text = { rating: '8' }

    expect(run(missing)).toBe(missing)
    expect(run(text)).toBe(text)
    expect(run(undefined)).toBeUndefined()
  })
})
