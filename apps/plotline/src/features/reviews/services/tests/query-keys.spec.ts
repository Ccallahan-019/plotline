import { describe, expect, it } from 'vitest'

import { normalizedFiltersFromQueryKey, reviewQueryKeys } from '../query-keys'

describe('reviewQueryKeys', () => {
  it('uses one list key for the default page and one key for the summary', () => {
    expect(reviewQueryKeys.list()).toEqual(
      reviewQueryKeys.list({ page: 1, pageSize: 100, sort: 'recently-rated' }),
    )
    expect(reviewQueryKeys.list({ q: '  alien  ' })).toEqual(reviewQueryKeys.list({ q: 'alien' }))
    expect(reviewQueryKeys.list()[0]).toBe('reviews')
    expect(reviewQueryKeys.summary()).toEqual(['reviews', 'summary'])
    expect(reviewQueryKeys.lists()).toEqual(['reviews', 'list'])
  })

  it('reads the filters back off a list key and ignores other keys', () => {
    const key = reviewQueryKeys.list({ mediaType: 'tv', written: true })

    expect(normalizedFiltersFromQueryKey(key)).toEqual(key[2])
    expect(normalizedFiltersFromQueryKey(reviewQueryKeys.summary())).toBeNull()
    expect(normalizedFiltersFromQueryKey(['reviews', 'list', { page: '1' }])).toBeNull()
  })
})
