import { describe, expect, it } from 'vitest'

import { getWatchlistBadgeValues } from '../get-watchlist-badge-values'

describe('getWatchlistBadgeValues', () => {
  it('lists the any or none flag and each watchlist name separately', () => {
    const context = {
      watchlistNameById: new Map<number, string>([[1, 'Horror']]),
    }

    expect(getWatchlistBadgeValues({ onWatchlist: true }, context)).toEqual(['Any'])
    expect(getWatchlistBadgeValues({ onWatchlist: false }, context)).toEqual(['None'])
    expect(getWatchlistBadgeValues({ watchlistIds: [1, 2] }, context)).toEqual([
      'Horror',
      'Watchlist 2',
    ])
    expect(
      getWatchlistBadgeValues({ onWatchlist: true, watchlistIds: [1, 2] }, context),
    ).toEqual(['Horror', 'Watchlist 2'])
    expect(
      getWatchlistBadgeValues({ onWatchlist: false, watchlistIds: [1] }, context),
    ).toEqual(['None', 'Horror'])
  })
})
