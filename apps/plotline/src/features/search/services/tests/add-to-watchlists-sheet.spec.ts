import { describe, expect, it } from 'vitest'

import type { MediaDisplay } from '@/features/media-grid/types'

import {
  addTitlesToWatchlistsToast,
  addToWatchlistsSections,
  addToWatchlistsSelectionError,
  alreadyOnListCount,
  alreadyOnListHint,
  normalizeAddTitlesToWatchlistsResult,
  overlapCountsForSelection,
  overlapCountsStatus,
  parseWatchlistMembershipCounts,
  selectedLibraryItemIds,
  setWatchlistChecked,
  splitWatchlistsByKind,
  toAddTitlesToWatchlistsInput,
  toAddToWatchlistsListState,
  watchlistOverlapCounts,
} from '../add-to-watchlists-sheet'
import { type SelectedSearchTitle, toSelectedSearchTitle } from '../selected-search-titles'

const fightClub: MediaDisplay = {
  mediaType: 'movie',
  title: 'Fight Club',
  tmdbId: 550,
}

describe('addToWatchlistsSelectionError', () => {
  it('allows a selection within the add cap', () => {
    expect(addToWatchlistsSelectionError(0, 0)).toBeNull()
    expect(addToWatchlistsSelectionError(100, 5)).toBeNull()
  })

  it('explains when the selection is past the add cap', () => {
    expect(addToWatchlistsSelectionError(101, 0)).toBe('You can add up to 100 titles at a time.')
  })

  it('explains when titles times lists is past the pair cap', () => {
    expect(addToWatchlistsSelectionError(100, 6)).toBe(
      "Titles times lists can't exceed 500. Choose fewer titles or lists.",
    )
  })
})

describe('alreadyOnListHint', () => {
  it('stays quiet when none of the selection is on the list', () => {
    expect(alreadyOnListHint(0, 4)).toBeNull()
    expect(alreadyOnListHint(undefined, 4)).toBeNull()
    expect(alreadyOnListHint(-1, 4)).toBeNull()
  })

  it('counts every selected title, including ones already on the list', () => {
    expect(alreadyOnListHint(1, 4)).toBe('1 of 4 already on this list')
    expect(alreadyOnListHint(2, 2)).toBe('2 of 2 already on this list')
  })
})

describe('alreadyOnListCount', () => {
  it('reads the count for a watchlist', () => {
    expect(alreadyOnListCount(new Map([[3, 2]]), 3)).toBe(2)
  })

  it('treats a missing watchlist as no overlap', () => {
    expect(alreadyOnListCount(new Map([[3, 2]]), 4)).toBe(0)
  })
})

describe('splitWatchlistsByKind', () => {
  it('keeps system lists with challenges turned off in watchlists', () => {
    const watchlist = { challenge: { enabled: false }, id: 1, name: 'Watchlist' }
    const currentlyWatching = { id: 2, name: 'Currently Watching' }
    const challenge = { challenge: { enabled: true }, id: 3, name: '2026' }
    const unset = { challenge: { enabled: null }, id: 4, name: 'Queue' }
    const missing = { challenge: null, id: 5, name: 'Later' }

    expect(
      splitWatchlistsByKind([challenge, watchlist, currentlyWatching, unset, missing]),
    ).toEqual({
      challenges: [challenge],
      watchlists: [watchlist, currentlyWatching, unset, missing],
    })
  })

  it('returns empty groups when there is nothing to show', () => {
    expect(splitWatchlistsByKind([])).toEqual({
      challenges: [],
      watchlists: [],
    })
  })
})

describe('addToWatchlistsSections', () => {
  it('omits an empty group and keeps watchlists ahead of challenges', () => {
    const watchlist = { id: 1, name: 'Watchlist' }
    const challenge = { id: 2, name: '2026' }

    expect(
      addToWatchlistsSections({
        challenges: [challenge],
        watchlists: [watchlist],
      }),
    ).toEqual([
      { lists: [watchlist], title: 'Watchlists' },
      { lists: [challenge], title: 'Challenges' },
    ])

    expect(
      addToWatchlistsSections({
        challenges: [challenge],
        watchlists: [],
      }),
    ).toEqual([{ lists: [challenge], title: 'Challenges' }])
  })
})

describe('toAddToWatchlistsListState', () => {
  const watchlist = { id: 1, name: 'Watchlist' }
  const challenge = { challenge: { enabled: true }, id: 2, name: '2026' }

  it('stays on loading until the first result arrives', () => {
    expect(
      toAddToWatchlistsListState({
        data: undefined,
        errorUpdateCount: 0,
        isFetching: false,
        isPending: true,
      }),
    ).toEqual({ status: 'loading' })
  })

  it('keeps a failed query on the error state while it retries', () => {
    // A query with no data reports pending again for the length of the retry.
    expect(
      toAddToWatchlistsListState({
        data: undefined,
        errorUpdateCount: 1,
        isFetching: true,
        isPending: true,
      }),
    ).toEqual({ isRetrying: true, status: 'error' })
  })

  it('treats a successful empty list as empty', () => {
    expect(
      toAddToWatchlistsListState({
        data: [],
        errorUpdateCount: 0,
        isFetching: false,
        isPending: false,
      }),
    ).toEqual({ status: 'empty' })
  })

  it('keeps loaded lists when a later refetch fails', () => {
    expect(
      toAddToWatchlistsListState({
        data: [watchlist, challenge],
        errorUpdateCount: 1,
        isFetching: false,
        isPending: false,
      }),
    ).toEqual({
      sections: [
        { lists: [watchlist], title: 'Watchlists' },
        { lists: [challenge], title: 'Challenges' },
      ],
      status: 'ready',
    })

    expect(
      toAddToWatchlistsListState({
        data: [],
        errorUpdateCount: 1,
        isFetching: false,
        isPending: false,
      }),
    ).toEqual({ status: 'empty' })
  })

  it('splits a successful list into sections', () => {
    expect(
      toAddToWatchlistsListState({
        data: [watchlist, challenge],
        errorUpdateCount: 0,
        isFetching: false,
        isPending: false,
      }),
    ).toEqual({
      sections: [
        { lists: [watchlist], title: 'Watchlists' },
        { lists: [challenge], title: 'Challenges' },
      ],
      status: 'ready',
    })
  })
})

describe('selectedLibraryItemIds', () => {
  it('keeps unique library item ids in sorted order', () => {
    expect(
      selectedLibraryItemIds([
        { libraryItemId: 8 },
        {},
        { libraryItemId: 2 },
        { libraryItemId: 8 },
      ]),
    ).toEqual([2, 8])
  })
})

describe('setWatchlistChecked', () => {
  it('adds a watchlist without changing the previous set', () => {
    const selected = new Set<number>()
    const next = setWatchlistChecked(selected, 4, true)

    expect([...next]).toEqual([4])
    expect(selected.size).toBe(0)
  })

  it('returns the same set when the checkbox is already in that state', () => {
    const selected = new Set([4])

    expect(setWatchlistChecked(selected, 4, true)).toBe(selected)
    expect(setWatchlistChecked(new Set(), 4, false).size).toBe(0)
  })

  it('removes a watchlist that was unchecked', () => {
    const selected = new Set([4, 9])

    expect([...setWatchlistChecked(selected, 4, false)]).toEqual([9])
    expect(selected.has(4)).toBe(true)
  })
})

describe('overlap counts', () => {
  const counts = new Map([[1, 2]])

  it('hides hints until a selection with library items has a successful query', () => {
    expect(overlapCountsStatus([], false, false)).toBe('ready')
    expect(overlapCountsStatus([4], false, false)).toBe('loading')
    expect(overlapCountsStatus([4], true, false)).toBe('error')
    expect(overlapCountsStatus([4], false, true)).toBe('ready')
    expect(overlapCountsForSelection([], counts)).toBeInstanceOf(Map)
    expect(overlapCountsForSelection([], counts).size).toBe(0)
    expect(overlapCountsForSelection([4], undefined).size).toBe(0)
    expect(overlapCountsForSelection([4], counts)).toBe(counts)
  })

  it('maps watchlist ids and keeps the later count when an id repeats', () => {
    expect(
      watchlistOverlapCounts([
        { count: 1, watchlistId: 3 },
        { count: 4, watchlistId: 3 },
      ]).get(3),
    ).toBe(4)
  })
})

describe('parseWatchlistMembershipCounts', () => {
  it('accepts an array of counts', () => {
    expect(parseWatchlistMembershipCounts([{ count: 2, watchlistId: 5 }])).toEqual([
      { count: 2, watchlistId: 5 },
    ])
  })

  it('rejects a body that is not an array of counts', () => {
    expect(() => parseWatchlistMembershipCounts({ counts: [] })).toThrow(/array/)
    expect(() => parseWatchlistMembershipCounts([{ count: -1, watchlistId: 1 }])).toThrow(/invalid/)
  })
})

describe('addTitlesToWatchlistsToast', () => {
  it('describes a full add when every membership was created', () => {
    expect(
      addTitlesToWatchlistsToast({
        alreadyPresent: 0,
        created: 4,
        watchlistSlugs: ['queue'],
      }),
    ).toEqual({
      description: 'The selected titles have been added to your watchlists.',
      message: 'Added to Watchlists',
      tone: 'success',
    })
  })

  it('describes a partial add when some titles were already listed', () => {
    expect(
      addTitlesToWatchlistsToast({
        alreadyPresent: 2,
        created: 1,
        watchlistSlugs: ['queue'],
      }),
    ).toEqual({
      description: 'The rest have been added to your watchlists.',
      message: 'Some Titles Were Already Listed',
      tone: 'success',
    })
  })

  it('describes a no-op when every title was already on every list', () => {
    expect(
      addTitlesToWatchlistsToast({
        alreadyPresent: 3,
        created: 0,
        watchlistSlugs: ['queue'],
      }),
    ).toEqual({
      description: 'Every selected title was already on every selected list.',
      message: 'Already on These Lists',
      tone: 'neutral',
    })
  })
})

describe('normalizeAddTitlesToWatchlistsResult', () => {
  it('reads created, already present, and slugs', () => {
    expect(
      normalizeAddTitlesToWatchlistsResult({
        alreadyPresent: 1,
        created: 3,
        watchlistSlugs: ['watchlist', ''],
      }),
    ).toEqual({
      alreadyPresent: 1,
      created: 3,
      watchlistSlugs: ['watchlist'],
    })
  })

  it('fills zeros when the body is missing those fields', () => {
    expect(normalizeAddTitlesToWatchlistsResult(null)).toEqual({
      alreadyPresent: 0,
      created: 0,
      watchlistSlugs: [],
    })
    expect(normalizeAddTitlesToWatchlistsResult({ created: -2 })).toEqual({
      alreadyPresent: 0,
      created: 0,
      watchlistSlugs: [],
    })
  })
})

describe('toAddTitlesToWatchlistsInput', () => {
  it('sends tmdb fields and a copy of the checked watchlist ids', () => {
    const title = toSelectedSearchTitle(fightClub, 12)
    const watchlistIds = [4, 8]

    if (title === null) {
      throw new Error('expected a selectable title')
    }

    const input = toAddTitlesToWatchlistsInput([title], watchlistIds)

    expect(input.titles).toEqual([
      expect.objectContaining({
        mediaType: 'movie',
        title: 'Fight Club',
        tmdbId: 550,
      }),
    ])
    expect(input.watchlistIds).toEqual([4, 8])
    expect(input.watchlistIds).not.toBe(watchlistIds)
  })

  it('rejects a selected title with no tmdb id', () => {
    const title: SelectedSearchTitle = {
      key: 'movie:1',
      media: { mediaType: 'movie', title: 'Untitled' },
    }

    expect(() => toAddTitlesToWatchlistsInput([title], [1])).toThrow(/tmdbId/)
  })
})
