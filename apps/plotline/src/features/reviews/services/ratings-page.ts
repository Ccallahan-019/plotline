import type { LibraryItem, Review } from '@plotline/payload-types'
import type { MediaType } from '@plotline/shared/constants'

import type { TitleSearchRowClassification } from '@/features/search/services/classify-title-search-row'
import type { TitleSearchHit } from '@/features/search/services/to-title-search-hits'

import { formatWatchedDate } from '@/features/dashboard/services/format-dashboard'
import { formatReleaseYear } from '@/features/media-grid/grid/services/media-display-helpers'
import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

import type { UpsertReviewInput } from './parse-review-write'

import { hasCommunityScore, ratingDelta } from './rating-delta'
import { formatStarsOutOfFive, starsFromStoredRating } from './rating-score'
import { type RatingSummary } from './rating-summary'
import { hasWrittenBody } from './review-excerpt'
import {
  DEFAULT_REVIEW_LIST_SORT,
  DEFAULT_REVIEW_PAGE,
  DEFAULT_REVIEW_PAGE_SIZE,
  normalizeReviewListFilters,
  type ReviewListQuery,
} from './review-list'

/** Sorts offered on My Ratings. Recently rated is the default. */
export const RATINGS_SORT_OPTIONS = [
  { label: 'Recently Rated', value: 'recently-rated' },
  { label: 'Oldest Rated', value: 'oldest-rated' },
  { label: 'Highest Rated', value: 'highest' },
  { label: 'Lowest Rated', value: 'lowest' },
  { label: 'By Title', value: 'title' },
] as const

export type RatingsSort = (typeof RATINGS_SORT_OPTIONS)[number]['value']

/** Type filter on My Ratings. `all` leaves `mediaType` off the list request. */
export const RATINGS_TYPE_FILTERS = ['all', 'movie', 'tv'] as const

/** Library lookup while the rate dialog is open. Stars wait until this is `ready`. */
export type RateSomethingLibraryStatus = 'failed' | 'pending' | 'ready'

export type RateSomethingRow = {
  classification: TitleSearchRowClassification
  libraryItem?: LibraryItem
} & TitleSearchHit

export type RateSomethingSearchState = {
  isAwaitingResults: boolean
  isSearchBusy: boolean
  isSearchError: boolean
}

/** Catalog upsert for the title chosen in the rate dialog. */
export type RateSomethingSelectionPhase = 'error' | 'loading' | 'ready'

/** Panel the selected title shows. Catalog failure wins over the library lookup. */
export type RateSomethingSelectionView = 'catalog-error' | 'library-error' | 'loading' | 'ready'

export type RatingsSummaryCard = {
  description: null | string
  label: string
  value: string
}

export type RatingsTableRow = {
  communityLabel: null | string
  deltaLabel: null | string
  hasWrittenReview: boolean
  href: string
  id: number
  mediaType: MediaType
  posterUrl: null | string
  ratedAt: string
  rating: number
  scoreLabel: string
  title: string
  year: null | string
}

export type RatingsTypeFilter = (typeof RATINGS_TYPE_FILTERS)[number]

const RATINGS_MEDIA_TYPE_LABELS = {
  movie: 'Film',
  tv: 'TV',
} as const satisfies Record<MediaType, 'Film' | 'TV'>

const RATINGS_TYPE_LABELS = {
  all: 'All',
  movie: 'Film',
  tv: 'TV',
} as const satisfies Record<RatingsTypeFilter, string>

/** Every search hit can be rated, including titles already in the library. */
const RATE_TITLE_CLASSIFICATION: TitleSearchRowClassification = {
  disabled: false,
  reason: null,
  showStatus: false,
  state: 'new',
}

const MISSING_SCORE = '—'

export type RatingsDeltaTone = 'negative' | 'neutral' | 'positive'

/**
 * Rated-column label for one review timestamp.
 *
 * Uses the viewer's calendar day. Today and yesterday use those words. A day
 * in the current year is `Oct 12`. Any other year includes the year.
 *
 * @param iso - `updatedAt` on the review
 * @param timeZone - IANA zone for the calendar day
 * @param now - Instant that defines today
 * @returns The day label, or null when `iso` is not a date
 */
export function formatRatedDate(iso: string, timeZone: string, now: Date): null | string {
  return formatWatchedDate(iso, timeZone, now)
}

/**
 * True when search text or a film/TV filter should change the empty state.
 *
 * Sort and page do not count. An empty profile still uses the unrated copy
 * when the list is only reordered.
 *
 * @param input.mediaType - All, film, or TV
 * @param input.query - Title search, before or after trimming
 * @returns Whether the list is filtered
 */
export function hasRatingsListFilters(input: {
  mediaType: RatingsTypeFilter
  query: string
}): boolean {
  const { mediaType, query } = input

  return mediaType !== 'all' || query.trim().length > 0
}

/**
 * True when the list request is the first unfiltered, recently rated page.
 *
 * Server-prefetched rows belong on that query only.
 *
 * @param query - Filters about to be sent
 * @returns Whether the default ratings page can use prefetched rows
 */
export function isDefaultRatingsListQuery(query: ReviewListQuery): boolean {
  const { mediaType, page, pageSize, q, rating, sort, written } = normalizeReviewListFilters(query)

  return (
    mediaType == null &&
    page === DEFAULT_REVIEW_PAGE &&
    pageSize === DEFAULT_REVIEW_PAGE_SIZE &&
    q == null &&
    rating == null &&
    sort === DEFAULT_REVIEW_LIST_SORT &&
    written == null
  )
}

/**
 * True when `value` is one of the My Ratings sorts.
 *
 * @param value - Select value
 * @returns Whether the sort can be sent on the ratings list
 */
export function isRatingsSort(value: string): value is RatingsSort {
  return RATINGS_SORT_OPTIONS.some((option) => option.value === value)
}

/**
 * True when `value` is All, Film, or TV.
 *
 * @param value - Toggle value
 * @returns Whether the type filter can be applied
 */
export function isRatingsTypeFilter(value: string): value is RatingsTypeFilter {
  return RATINGS_TYPE_FILTERS.some((filter) => filter === value)
}

/**
 * Whether the rate dialog can read a library watch date.
 *
 * Stars stay hidden until the lookup settles. A failure is separate from
 * still loading, so the dialog can retry instead of treating a failed
 * request as an empty library. A closed dialog is ready because nothing is
 * waiting on that request.
 *
 * @param input.hasLibrary - The lookup returned rows, including an empty list
 * @param input.isError - The lookup failed
 * @param input.isFetching - A retry is in flight
 * @param input.open - The dialog is open
 * @returns `ready` when the lookup finished or the dialog is closed
 */
export function rateSomethingLibraryStatus(input: {
  hasLibrary: boolean
  isError: boolean
  isFetching: boolean
  open: boolean
}): RateSomethingLibraryStatus {
  const { hasLibrary, isError, isFetching, open } = input

  if (!open || hasLibrary) {
    return 'ready'
  }

  if (isError && !isFetching) {
    return 'failed'
  }

  return 'pending'
}

/**
 * What a finished rate-something save may still change in the dialog.
 *
 * The save releases its lock only when it is still the latest one. It closes
 * the dialog only when that same dialog session started it, so dismissing the
 * dialog or starting another title is left alone. The request itself still
 * finishes either way.
 *
 * @param started - Save and dialog session captured when this save began
 * @param current - Save and dialog session at the moment the request settles
 * @returns Whether this completion may release the lock and close the dialog
 */
export function rateSomethingSaveCompletion(
  started: { saveId: number; sessionId: number },
  current: { saveId: number; sessionId: number },
): { closeDialog: boolean; releaseLock: boolean } {
  const { saveId: startedSaveId, sessionId: startedSessionId } = started
  const { saveId: currentSaveId, sessionId: currentSessionId } = current
  const isLatestSave = currentSaveId === startedSaveId

  return {
    closeDialog: isLatestSave && currentSessionId === startedSessionId,
    releaseLock: isLatestSave,
  }
}

/**
 * Search flags for the rate-something dialog.
 *
 * Busy covers the debounce wait and the in-flight request. An error shows
 * only after that request settles. Awaiting results is a busy search with
 * no hits yet.
 *
 * @param input.canSearch - True when the trimmed query is long enough to search
 * @param input.debouncedQuery - Text last sent to TMDB
 * @param input.hitCount - Hits for the current query
 * @param input.isError - The search query failed
 * @param input.isFetching - A search request is in flight
 * @param input.query - Trimmed text in the field
 * @returns Busy, error, and awaiting-results flags
 */
export function rateSomethingSearchState(input: {
  canSearch: boolean
  debouncedQuery: string
  hitCount: number
  isError: boolean
  isFetching: boolean
  query: string
}): RateSomethingSearchState {
  const { canSearch, debouncedQuery, hitCount, isError, isFetching, query } = input
  const isSearchBusy = canSearch && (query !== debouncedQuery || isFetching)

  return {
    isAwaitingResults: canSearch && hitCount === 0 && !isError && isSearchBusy,
    isSearchBusy,
    isSearchError: canSearch && isError && !isFetching,
  }
}

/**
 * Year and Film/TV line under a title chosen in the rate dialog.
 *
 * A missing year is left out. The type label is always present.
 *
 * @param input.mediaType - `movie` or `tv`
 * @param input.releaseDate - Release or first-air date, when TMDB sent one
 * @returns `1999 · Film` or `TV`
 */
export function rateSomethingSelectionDetail(input: {
  mediaType: MediaType
  releaseDate?: null | string
}): string {
  const { mediaType, releaseDate } = input
  const year = formatReleaseYear(releaseDate)

  return [year, ratingsMediaTypeLabel(mediaType)].filter(Boolean).join(' · ')
}

/**
 * Which block the selected title shows.
 *
 * A catalog failure wins. Stars appear only when the catalog row is ready
 * and the library lookup has settled, so a watch date is not skipped.
 *
 * @param input.libraryStatus - Library lookup for the open dialog
 * @param input.phase - Catalog upsert for the chosen title
 * @returns The panel to render
 */
export function rateSomethingSelectionView(input: {
  libraryStatus: RateSomethingLibraryStatus
  phase: RateSomethingSelectionPhase
}): RateSomethingSelectionView {
  const { libraryStatus, phase } = input

  if (phase === 'error') {
    return 'catalog-error'
  }

  if (libraryStatus === 'failed') {
    return 'library-error'
  }

  if (libraryStatus === 'pending' || phase !== 'ready') {
    return 'loading'
  }

  return 'ready'
}

/**
 * Color tone for a signed star delta on My Ratings.
 *
 * `+0.5` is ahead of the crowd, `-0.7` is behind, and `±0.0` matches.
 *
 * @param deltaLabel - Signed one-decimal label, such as `+0.5` or `±0.0`
 * @returns The tone the community column paints
 */
export function ratingsDeltaTone(deltaLabel: string): RatingsDeltaTone {
  if (deltaLabel.startsWith('+')) {
    return 'positive'
  }

  if (deltaLabel.startsWith('-')) {
    return 'negative'
  }

  return 'neutral'
}

/**
 * Empty-table copy for the current filters.
 *
 * A type or title filter that matches nothing is a search miss. An unfiltered
 * empty list means the profile has not rated anything.
 *
 * @param hasFilters - True when a type or title filter is active
 * @returns The empty-state title and description
 */
export function ratingsEmptyState(hasFilters: boolean): { description: string; title: string } {
  if (hasFilters) {
    return {
      description: 'Try a different title, or show films and TV together.',
      title: 'No matching titles',
    }
  }

  return {
    description: 'Rate a film or series and it will show up here.',
    title: 'No ratings yet',
  }
}

/**
 * List request for the ratings table.
 *
 * `all` omits `mediaType`. A blank search is omitted. Written and exact-rating
 * filters stay off, so every review row can appear.
 *
 * @param input.mediaType - All, film, or TV
 * @param input.page - Page starting at 1
 * @param input.query - Title search
 * @param input.sort - Ratings sort
 * @returns Filters for `GET /api/reviews`
 */
export function ratingsListQuery(input: {
  mediaType: RatingsTypeFilter
  page: number
  query: string
  sort: RatingsSort
}): ReviewListQuery {
  const { mediaType, page, query, sort } = input
  const trimmed = query.trim()

  return {
    page,
    sort,
    ...(mediaType === 'all' ? {} : { mediaType }),
    ...(trimmed.length > 0 ? { q: trimmed } : {}),
  }
}

/**
 * Film or TV label for ratings copy.
 *
 * This page says Film and TV. `mediaTypeLabel` still says Series everywhere else.
 *
 * @param mediaType - `movie` or `tv`
 * @returns `Film` or `TV`
 */
export function ratingsMediaTypeLabel(mediaType: MediaType): 'Film' | 'TV' {
  return RATINGS_MEDIA_TYPE_LABELS[mediaType]
}

/**
 * Page to request after the current one can no longer show a rating.
 *
 * Deleting the last row on a later page leaves that page empty and lowers
 * `totalPages`. A page whose media did not populate is the same dead end.
 * The first page stays put so an unrated profile can show its empty state.
 *
 * @param page - Page the table is showing
 * @param result - Payload page, including totals and docs
 * @returns `page`, the last page that still exists, or the previous page when this one has no visible rows
 */
export function ratingsPageAfterEmpty(
  page: number,
  result: { docs: readonly Review[]; totalPages: number },
): number {
  const { docs, totalPages } = result
  const lastPage = Math.max(totalPages, 1)

  if (page > lastPage) {
    return lastPage
  }

  if (page > 1 && toRatingsTableRows(docs).length === 0) {
    return page - 1
  }

  return page
}

/**
 * One-decimal user score, or an em dash when there is no rating yet.
 *
 * @param storedRating - Stored 0.5–10 score, or empty
 * @returns `4.5`, or `—` when empty
 */
export function ratingsScoreLabel(storedRating: null | number): string {
  if (storedRating == null || !Number.isFinite(storedRating)) {
    return MISSING_SCORE
  }

  return formatStarsOutOfFive(starsFromStoredRating(storedRating))
}

/**
 * Label for the ratings sort control.
 *
 * @param sort - Active ratings sort
 * @returns The menu label, such as `Recently rated`
 */
export function ratingsSortLabel(sort: RatingsSort): string {
  return RATINGS_SORT_OPTIONS.find((option) => option.value === sort)?.label ?? 'Recently rated'
}

/**
 * Summary cards for the unfiltered totals.
 *
 * Counts, means, and crowd copy come from the summary endpoint. A missing mean
 * is an em dash. Community copy says when none of the rated titles have a
 * `voteAverage`.
 *
 * @param summary - Unfiltered lifetime totals
 * @returns Cards in display order: count, your average, community average, crowd
 */
export function ratingsSummaryCards(summary: RatingSummary): RatingsSummaryCard[] {
  const { communityMean, count, crowdCopy, filmCount, meanDelta, tvCount, yourMean } = summary

  return [
    {
      description: `${filmCount} Film · ${tvCount} Series`,
      label: 'Titles Rated',
      value: String(count),
    },
    {
      description: yourMean == null ? null : 'Out of 5',
      label: 'Your Average',
      value: yourMean == null ? MISSING_SCORE : formatStarsOutOfFive(yourMean),
    },
    {
      description: communityDescription(communityMean, count),
      label: 'Community Average',
      value: communityMean == null ? MISSING_SCORE : formatStarsOutOfFive(communityMean),
    },
    {
      description: crowdCopy,
      label: 'Versus the Crowd',
      value: meanDelta?.label ?? MISSING_SCORE,
    },
  ]
}

/**
 * Toggle label for All, Film, or TV.
 *
 * @param mediaType - Active type filter
 * @returns The toggle label
 */
export function ratingsTypeLabel(mediaType: RatingsTypeFilter): string {
  return RATINGS_TYPE_LABELS[mediaType]
}

/**
 * Upsert payload for a rating saved from search.
 *
 * Copies `lastWatchedAt` when the library row has a real date. An omitted
 * date leaves an existing review's watch date unchanged.
 *
 * @param input.lastWatchedAt - Library watch timestamp, when the title is in the library
 * @param input.mediaId - Catalog media id
 * @param input.rating - Stored 0.5–10 score
 * @returns The body for `PUT /api/reviews`
 */
export function toRateSomethingReviewInput(input: {
  lastWatchedAt: null | string | undefined
  mediaId: number
  rating: number
}): UpsertReviewInput {
  const { lastWatchedAt, mediaId, rating } = input
  const watchedAt = watchedAtFromLibraryItem(lastWatchedAt)

  return {
    mediaId,
    rating,
    ...(watchedAt !== undefined ? { watchedAt } : {}),
  }
}

/**
 * Search hits for the rate-something dialog.
 *
 * Rows stay selectable when the title is already in the library. The library
 * item is attached so a later save can copy `lastWatchedAt`.
 *
 * @param hits - TMDB hits for the current query
 * @param libraryItems - Library rows keyed by `movie:550`
 * @returns Rows the shared result list can render
 */
export function toRateSomethingRows(
  hits: readonly TitleSearchHit[],
  libraryItems: ReadonlyMap<string, LibraryItem>,
): RateSomethingRow[] {
  return hits.map((hit) => ({
    ...hit,
    classification: RATE_TITLE_CLASSIFICATION,
    libraryItem: libraryItems.get(hit.key),
  }))
}

/**
 * One ratings-table row, or null when media was not populated.
 *
 * The score is one decimal out of 5. Community score and delta are omitted
 * when `voteAverage` is missing. A trimmed body marks the row as a written
 * review so delete can ask before removing the prose.
 *
 * @param review - Review with depth-1 media when the catalog row loaded
 * @returns Fields the table renders, or null when the title is only an id
 */
export function toRatingsTableRow(review: Review): null | RatingsTableRow {
  const { body, id, media, rating, updatedAt } = review

  if (typeof media !== 'object' || media == null) {
    return null
  }

  const { mediaType, posterPath, releaseDate, title, tmdbId, voteAverage } = media
  const delta = ratingDelta(rating, voteAverage)

  return {
    communityLabel: hasCommunityScore(voteAverage)
      ? formatStarsOutOfFive(starsFromStoredRating(voteAverage))
      : null,
    deltaLabel: delta?.label ?? null,
    hasWrittenReview: hasWrittenBody(body),
    href: `/dashboard/title/${mediaType}/${tmdbId}`,
    id,
    mediaType,
    posterUrl: tmdbMediaUrl(posterPath, 'w342'),
    ratedAt: updatedAt,
    rating,
    scoreLabel: ratingsScoreLabel(rating),
    title,
    year: formatReleaseYear(releaseDate),
  }
}

/**
 * Table rows for a reviews page, dropping titles that did not populate.
 *
 * @param reviews - Docs from one ratings page
 * @returns Rows that can render a poster, type, and score
 */
export function toRatingsTableRows(reviews: readonly Review[]): RatingsTableRow[] {
  return reviews.flatMap((review) => {
    const row = toRatingsTableRow(review)

    return row == null ? [] : [row]
  })
}

/**
 * Watch date to copy onto a rating made from search.
 *
 * The library item's `lastWatchedAt` is copied when it is a real date. A
 * missing or blank value stays unset so an existing review keeps its date.
 *
 * @param lastWatchedAt - Library item watch timestamp, when the title is in the library
 * @returns The date to send, or `undefined` when the upsert should omit it
 */
export function watchedAtFromLibraryItem(
  lastWatchedAt: null | string | undefined,
): string | undefined {
  if (lastWatchedAt == null) {
    return undefined
  }

  const trimmed = lastWatchedAt.trim()

  if (trimmed.length === 0 || Number.isNaN(Date.parse(trimmed))) {
    return undefined
  }

  return trimmed
}

// Supporting line under the community average. Rated titles with no votes say so.
function communityDescription(communityMean: null | number, count: number): null | string {
  if (communityMean != null) {
    return 'Out of 5'
  }

  if (count === 0) {
    return null
  }

  return 'No community scores'
}
