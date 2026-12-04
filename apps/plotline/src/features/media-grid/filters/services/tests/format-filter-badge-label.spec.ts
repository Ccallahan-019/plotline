import { describe, expect, it } from 'vitest'

import { formatFilterBadgeLabel } from '../format-filter-badge-label'

describe('formatFilterBadgeLabel', () => {
  it('joins two or fewer values in full', () => {
    expect(formatFilterBadgeLabel(['Action'])).toEqual({
      fullLabel: 'Action',
      isTruncated: false,
      label: 'Action',
    })

    expect(formatFilterBadgeLabel(['Action', 'Comedy'])).toEqual({
      fullLabel: 'Action, Comedy',
      isTruncated: false,
      label: 'Action, Comedy',
    })
  })

  it('caps longer lists at two values and keeps the complete list', () => {
    expect(formatFilterBadgeLabel(['Action', 'Comedy', 'Drama'])).toEqual({
      fullLabel: 'Action, Comedy, Drama',
      isTruncated: true,
      label: 'Action, Comedy + 1',
    })

    expect(formatFilterBadgeLabel(['Action', 'Comedy', 'Drama', 'Horror'])).toEqual({
      fullLabel: 'Action, Comedy, Drama, Horror',
      isTruncated: true,
      label: 'Action, Comedy + 2',
    })
  })

  it('keeps a comma that belongs to a single value', () => {
    expect(formatFilterBadgeLabel(['Action, Adventure'])).toEqual({
      fullLabel: 'Action, Adventure',
      isTruncated: false,
      label: 'Action, Adventure',
    })
  })
})
