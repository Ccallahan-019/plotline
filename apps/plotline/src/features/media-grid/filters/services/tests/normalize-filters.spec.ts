import { describe, expect, it } from 'vitest'

import { normalizeMediaFilters, toTmdbDiscoverFilters } from '../normalize-filters'

describe('normalizeMediaFilters certifications', () => {
  it('keeps a rating token and drops blank, NR, and unsafe text', () => {
    expect(
      normalizeMediaFilters({
        certificationMax: ' NR ',
        certificationMin: ' PG-13 ',
      }),
    ).toEqual({
      certificationMin: 'PG-13',
    })

    expect(normalizeMediaFilters({ certificationMin: 'PG-13;drop' })).toEqual({})
    expect(normalizeMediaFilters({ certificationMax: 'MA15+' })).toEqual({
      certificationMax: 'MA15+',
    })
  })
})

describe('toTmdbDiscoverFilters certifications', () => {
  it('sends the same tokens the search route keeps', () => {
    expect(
      toTmdbDiscoverFilters({
        certificationMax: 'nr',
        certificationMin: 'R',
      }),
    ).toMatchObject({
      certificationMax: undefined,
      certificationMin: 'R',
    })
  })
})
