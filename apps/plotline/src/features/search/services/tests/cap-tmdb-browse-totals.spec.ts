import type { TmdbClient, TmdbSearchResponse } from '@plotline/shared/tmdb'

import { describe, expect, it, vi } from 'vitest'

import { browseTmdb } from '../browse'
import {
  browsablePageCount,
  capTmdbBrowseTotals,
  isBrowsableTmdbPage,
} from '../cap-tmdb-browse-totals'

function browsePage(totalPages: number, totalResults: number): TmdbSearchResponse {
  return {
    page: 1,
    results: [],
    total_pages: totalPages,
    total_results: totalResults,
  }
}

describe('browsablePageCount', () => {
  it('keeps a normal page count and still allows page 1 when TMDB reports none', () => {
    expect(browsablePageCount(3)).toBe(3)
    expect(browsablePageCount(0)).toBe(1)
  })

  it('stops at the last page TMDB will serve', () => {
    expect(browsablePageCount(500)).toBe(500)
    expect(browsablePageCount(1001)).toBe(500)
  })
})

describe('isBrowsableTmdbPage', () => {
  it('accepts pages 1 through 500', () => {
    expect(isBrowsableTmdbPage(1)).toBe(true)
    expect(isBrowsableTmdbPage(500)).toBe(true)
  })

  it('rejects a missing, fractional, or past-the-cap page', () => {
    expect(isBrowsableTmdbPage(Number.NaN)).toBe(false)
    expect(isBrowsableTmdbPage(0)).toBe(false)
    expect(isBrowsableTmdbPage(1.5)).toBe(false)
    expect(isBrowsableTmdbPage(501)).toBe(false)
    expect(isBrowsableTmdbPage(1001)).toBe(false)
  })
})

describe('capTmdbBrowseTotals', () => {
  it('keeps a short result unchanged', () => {
    const response = browsePage(3, 45)

    expect(capTmdbBrowseTotals(response)).toBe(response)
  })

  it('keeps an exact 500-page result unchanged', () => {
    const response = browsePage(500, 10_000)

    expect(capTmdbBrowseTotals(response)).toBe(response)
  })

  it('caps the 20,001-result sentinel at the last fetchable page', () => {
    expect(capTmdbBrowseTotals(browsePage(1001, 20_001))).toEqual(browsePage(500, 10_000))
  })

  it('caps a catalog total that is larger than the page window', () => {
    expect(capTmdbBrowseTotals(browsePage(38_020, 760_385))).toEqual(browsePage(500, 10_000))
  })
})

describe('browseTmdb page cap', () => {
  it('returns capped totals and keeps the tagged results', async () => {
    const client = {
      discoverMovie: vi.fn().mockResolvedValue({
        page: 1,
        results: [{ id: 1, title: 'Example' }],
        total_pages: 1001,
        total_results: 20_001,
      }),
    }

    const result = await browseTmdb(
      client as unknown as TmdbClient,
      'discover',
      '',
      'movie',
      {},
      'popularity',
      1,
      'US',
    )

    expect(result).toEqual({
      page: 1,
      results: [{ id: 1, media_type: 'movie', title: 'Example' }],
      total_pages: 500,
      total_results: 10_000,
    })
  })
})
