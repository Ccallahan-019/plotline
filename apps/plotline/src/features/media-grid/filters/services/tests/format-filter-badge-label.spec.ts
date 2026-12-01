import { describe, expect, it } from 'vitest'

import { formatFilterBadgeLabel } from '../format-filter-badge-label'

describe('formatFilterBadgeLabel', () => {
  it('joins three or fewer values in full', () => {
    expect(formatFilterBadgeLabel(['Action'])).toEqual({
      fullLabel: 'Action',
      isTruncated: false,
      label: 'Action',
    })

    expect(formatFilterBadgeLabel(['Action', 'Comedy', 'Drama'])).toEqual({
      fullLabel: 'Action, Comedy, Drama',
      isTruncated: true,
      label: 'Action, Comedy + 1',
    })
  })

  it('caps longer lists at three values and keeps the complete list', () => {
    expect(formatFilterBadgeLabel(['Action', 'Comedy', 'Drama', 'Horror'])).toEqual({
      fullLabel: 'Action, Comedy, Drama, Horror',
      isTruncated: true,
      label: 'Action, Comedy, Drama + 2',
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
