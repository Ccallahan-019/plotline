import type { LibraryItem, Review } from '@plotline/payload-types'

import { describe, expect, it } from 'vitest'

import type { TitleSearchHit } from '@/features/search/services/to-title-search-hits'

import {
  formatRatedDate,
  hasRatingsListFilters,
  isDefaultRatingsListQuery,
  rateSomethingLibraryStatus,
  rateSomethingSaveCompletion,
  rateSomethingSearchState,
  rateSomethingSelectionDetail,
  rateSomethingSelectionView,
  RATINGS_SORT_OPTIONS,
  ratingsDeltaTone,
  ratingsEmptyState,
  ratingsListQuery,
  ratingsMediaTypeLabel,
  ratingsPageAfterEmpty,
  ratingsScoreLabel,
  ratingsSortLabel,
  ratingsSummaryCards,
  toRateSomethingReviewInput,
  toRateSomethingRows,
  toRatingsTableRow,
  toRatingsTableRows,
  watchedAtFromLibraryItem,
} from '../ratings-page'

const NOW = new Date('2026-10-14T15:00:00.000Z')
const TIME_ZONE = 'America/New_York'

describe('ratingsMediaTypeLabel', () => {
  it('says Film and TV on the ratings page', () => {
    expect(ratingsMediaTypeLabel('movie')).toBe('Film')
    expect(ratingsMediaTypeLabel('tv')).toBe('TV')
  })
})

describe('ratingsDeltaTone', () => {
  it('maps a signed delta to ahead, behind, or matching the crowd', () => {
    expect(ratingsDeltaTone('+0.5')).toBe('positive')
    expect(ratingsDeltaTone('-0.7')).toBe('negative')
    expect(ratingsDeltaTone('±0.0')).toBe('neutral')
  })
})

describe('ratingsScoreLabel', () => {
  it('shows one decimal out of 5, or an em dash when empty', () => {
    expect(ratingsScoreLabel(9)).toBe('4.5')
    expect(ratingsScoreLabel(null)).toBe('—')
    expect(ratingsScoreLabel(Number.NaN)).toBe('—')
  })
})

describe('ratingsSummaryCards', () => {
  it('shows zeros and em dashes when nothing is rated', () => {
    expect(
      ratingsSummaryCards({
        communityMean: null,
        count: 0,
        crowdCopy: null,
        filmCount: 0,
        meanDelta: null,
        privateCount: 0,
        tvCount: 0,
        yourMean: null,
      }),
    ).toEqual([
      { description: '0 Film · 0 Series', label: 'Titles Rated', value: '0' },
      { description: null, label: 'Your Average', value: '—' },
      { description: null, label: 'Community Average', value: '—' },
      { description: null, label: 'Versus the Crowd', value: '—' },
    ])
  })

  it('shows means, the film and TV split, and the crowd sentence', () => {
    expect(
      ratingsSummaryCards({
        communityMean: 4,
        count: 2,
        crowdCopy: "You've rated above the crowd on average",
        filmCount: 1,
        meanDelta: { label: '+0.5', stars: 0.5 },
        privateCount: 0,
        tvCount: 1,
        yourMean: 4.5,
      }),
    ).toEqual([
      { description: '1 Film · 1 Series', label: 'Titles Rated', value: '2' },
      { description: 'Out of 5', label: 'Your Average', value: '4.5' },
      { description: 'Out of 5', label: 'Community Average', value: '4.0' },
      {
        description: "You've rated above the crowd on average",
        label: 'Versus the Crowd',
        value: '+0.5',
      },
    ])
  })

  it('says when rated titles have no community score', () => {
    expect(
      ratingsSummaryCards({
        communityMean: null,
        count: 1,
        crowdCopy: null,
        filmCount: 1,
        meanDelta: null,
        privateCount: 1,
        tvCount: 0,
        yourMean: 4,
      })[2],
    ).toEqual({
      description: 'No community scores',
      label: 'Community Average',
      value: '—',
    })
  })
})

describe('ratings list query', () => {
  it('omits an unfiltered search and keeps the recently rated default', () => {
    const query = ratingsListQuery({
      mediaType: 'all',
      page: 1,
      query: '   ',
      sort: 'recently-rated',
    })

    expect(query).toEqual({ page: 1, sort: 'recently-rated' })
    expect(isDefaultRatingsListQuery(query)).toBe(true)
    expect(hasRatingsListFilters({ mediaType: 'all', query: '   ' })).toBe(false)
  })

  it('sends a film filter and a trimmed title search', () => {
    const query = ratingsListQuery({
      mediaType: 'movie',
      page: 2,
      query: '  alien ',
      sort: 'title',
    })

    expect(query).toEqual({ mediaType: 'movie', page: 2, q: 'alien', sort: 'title' })
    expect(isDefaultRatingsListQuery(query)).toBe(false)
    expect(hasRatingsListFilters({ mediaType: 'movie', query: 'alien' })).toBe(true)
  })

  it('offers recently rated, oldest, highest, lowest, and title', () => {
    expect(RATINGS_SORT_OPTIONS.map((option) => option.value)).toEqual([
      'recently-rated',
      'oldest-rated',
      'highest',
      'lowest',
      'title',
    ])
    expect(ratingsSortLabel('oldest-rated')).toBe('Oldest Rated')
  })
})

describe('ratingsEmptyState', () => {
  it('distinguishes an unrated profile from a search miss', () => {
    expect(ratingsEmptyState(false).title).toBe('No ratings yet')
    expect(ratingsEmptyState(true).title).toBe('No matching titles')
  })
})

describe('formatRatedDate', () => {
  it('uses today for a rating updated on the viewer’s current day', () => {
    expect(formatRatedDate('2026-10-14T12:00:00.000Z', TIME_ZONE, NOW)).toBe('Today')
    expect(formatRatedDate('not-a-date', TIME_ZONE, NOW)).toBeNull()
  })
})

describe('toRatingsTableRow', () => {
  it('maps a film to stars, the community delta, and the title page', () => {
    expect(
      toRatingsTableRow(
        review({
          body: '  A written review  ',
          media: media({ releaseDate: '1999-10-15', voteAverage: 8 }),
          rating: 9,
        }),
      ),
    ).toMatchObject({
      communityLabel: '4.0',
      deltaLabel: '+0.5',
      hasWrittenReview: true,
      href: '/dashboard/title/movie/550',
      mediaType: 'movie',
      posterUrl: 'https://image.tmdb.org/t/p/w342/poster.jpg',
      scoreLabel: '4.5',
      title: 'Fight Club',
      year: '1999',
    })
  })

  it('maps a series and skips a missing community score', () => {
    expect(
      toRatingsTableRow(
        review({
          body: '   ',
          media: media({
            mediaType: 'tv',
            posterPath: null,
            title: 'Severance',
            voteAverage: null,
          }),
          rating: 8,
        }),
      ),
    ).toMatchObject({
      communityLabel: null,
      deltaLabel: null,
      hasWrittenReview: false,
      href: '/dashboard/title/tv/550',
      mediaType: 'tv',
      posterUrl: null,
      year: null,
    })
  })

  it('drops a row whose media is only an id', () => {
    expect(toRatingsTableRow(review({ media: 10 }))).toBeNull()
    expect(toRatingsTableRows([review({ media: 10 }), review()])).toHaveLength(1)
  })
})

describe('ratingsPageAfterEmpty', () => {
  it('steps back when the current page is past the end or has no visible rows', () => {
    expect(ratingsPageAfterEmpty(2, { docs: [], totalPages: 1 })).toBe(1)
    expect(ratingsPageAfterEmpty(1, { docs: [], totalPages: 1 })).toBe(1)
    expect(ratingsPageAfterEmpty(2, { docs: [review()], totalPages: 2 })).toBe(2)
    expect(ratingsPageAfterEmpty(2, { docs: [review({ media: 10 })], totalPages: 2 })).toBe(1)
  })
})

describe('watchedAtFromLibraryItem', () => {
  it('copies a real watch date and omits a missing one', () => {
    expect(watchedAtFromLibraryItem(undefined)).toBeUndefined()
    expect(watchedAtFromLibraryItem(null)).toBeUndefined()
    expect(watchedAtFromLibraryItem('   ')).toBeUndefined()
    expect(watchedAtFromLibraryItem('not-a-date')).toBeUndefined()
    expect(watchedAtFromLibraryItem(' 2026-03-01T00:00:00.000Z ')).toBe('2026-03-01T00:00:00.000Z')
  })
})

describe('toRateSomethingReviewInput', () => {
  it('copies a real watch date and omits a missing one', () => {
    expect(
      toRateSomethingReviewInput({
        lastWatchedAt: ' 2026-03-01T00:00:00.000Z ',
        mediaId: 7,
        rating: 9,
      }),
    ).toEqual({
      mediaId: 7,
      rating: 9,
      watchedAt: '2026-03-01T00:00:00.000Z',
    })
    expect(toRateSomethingReviewInput({ lastWatchedAt: null, mediaId: 7, rating: 8 })).toEqual({
      mediaId: 7,
      rating: 8,
    })
  })
})

describe('rate something dialog', () => {
  it('joins the year and the film or TV label', () => {
    expect(rateSomethingSelectionDetail({ mediaType: 'movie', releaseDate: '1999-10-15' })).toBe(
      '1999 · Film',
    )
    expect(rateSomethingSelectionDetail({ mediaType: 'tv', releaseDate: null })).toBe('TV')
  })

  it('keeps stars hidden until the catalog row and the library lookup are ready', () => {
    expect(
      rateSomethingLibraryStatus({
        hasLibrary: false,
        isError: false,
        isFetching: true,
        open: true,
      }),
    ).toBe('pending')
    expect(
      rateSomethingLibraryStatus({
        hasLibrary: false,
        isError: true,
        isFetching: false,
        open: true,
      }),
    ).toBe('failed')
    expect(
      rateSomethingLibraryStatus({
        hasLibrary: false,
        isError: true,
        isFetching: true,
        open: true,
      }),
    ).toBe('pending')
    expect(
      rateSomethingLibraryStatus({
        hasLibrary: true,
        isError: false,
        isFetching: false,
        open: true,
      }),
    ).toBe('ready')
    expect(rateSomethingSelectionView({ libraryStatus: 'failed', phase: 'error' })).toBe(
      'catalog-error',
    )
    expect(rateSomethingSelectionView({ libraryStatus: 'failed', phase: 'ready' })).toBe(
      'library-error',
    )
    expect(rateSomethingSelectionView({ libraryStatus: 'pending', phase: 'ready' })).toBe('loading')
    expect(rateSomethingSelectionView({ libraryStatus: 'ready', phase: 'loading' })).toBe('loading')
    expect(rateSomethingSelectionView({ libraryStatus: 'ready', phase: 'ready' })).toBe('ready')
  })

  it('closes the dialog only for the save that is still current in that session', () => {
    const started = { saveId: 1, sessionId: 1 }

    expect(rateSomethingSaveCompletion(started, started)).toEqual({
      closeDialog: true,
      releaseLock: true,
    })
    expect(rateSomethingSaveCompletion(started, { saveId: 1, sessionId: 2 })).toEqual({
      closeDialog: false,
      releaseLock: true,
    })
    expect(rateSomethingSaveCompletion(started, { saveId: 2, sessionId: 2 })).toEqual({
      closeDialog: false,
      releaseLock: false,
    })
  })

  it('marks a short query idle and a settled failure as an error', () => {
    expect(
      rateSomethingSearchState({
        canSearch: false,
        debouncedQuery: '',
        hitCount: 0,
        isError: false,
        isFetching: false,
        query: 'a',
      }),
    ).toEqual({ isAwaitingResults: false, isSearchBusy: false, isSearchError: false })
    expect(
      rateSomethingSearchState({
        canSearch: true,
        debouncedQuery: 'alien',
        hitCount: 0,
        isError: true,
        isFetching: false,
        query: 'alien',
      }),
    ).toEqual({ isAwaitingResults: false, isSearchBusy: false, isSearchError: true })
    expect(
      rateSomethingSearchState({
        canSearch: true,
        debouncedQuery: 'ali',
        hitCount: 0,
        isError: false,
        isFetching: false,
        query: 'alien',
      }),
    ).toEqual({ isAwaitingResults: true, isSearchBusy: true, isSearchError: false })
  })
})

describe('toRateSomethingRows', () => {
  it('keeps a library title selectable and attaches its watch date', () => {
    const libraryItem = { id: 3, lastWatchedAt: '2026-03-01T00:00:00.000Z' } as LibraryItem
    const [row] = toRateSomethingRows([hit()], new Map([['movie:550', libraryItem]]))

    expect(row?.classification).toEqual({
      disabled: false,
      reason: null,
      showStatus: false,
      state: 'new',
    })
    expect(row?.libraryItem).toBe(libraryItem)
  })
})

function hit(): TitleSearchHit {
  return {
    display: { mediaType: 'movie', title: 'Fight Club', tmdbId: 550 },
    key: 'movie:550',
    media: { mediaType: 'movie', title: 'Fight Club', tmdbId: 550 },
  }
}

function media(overrides: Record<string, unknown> = {}): Review['media'] {
  return {
    id: 10,
    mediaType: 'movie',
    posterPath: '/poster.jpg',
    releaseDate: null,
    title: 'Fight Club',
    tmdbId: 550,
    voteAverage: 8,
    ...overrides,
  } as Review['media']
}

function review(overrides: Partial<Review> = {}): Review {
  return {
    createdAt: '2026-01-01T00:00:00.000Z',
    id: 1,
    media: media(),
    profile: 1,
    rating: 8,
    updatedAt: '2026-10-14T12:00:00.000Z',
    visibility: 'private',
    ...overrides,
  }
}
