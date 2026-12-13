import type { Review } from '@plotline/payload-types'
import type { MediaType } from '@plotline/shared/constants'

import type { UpdateReviewInput, UpsertReviewInput } from './parse-review-write'
import type { NormalizedReviewListFilters, ReviewsPage } from './review-list'

import { hasWrittenBody } from './review-excerpt'

type ReviewFieldPatch = {
  body?: null | string
  containsSpoilers?: boolean
  rating?: number
  visibility?: Review['visibility']
  watchedAt?: null | string
}

/**
 * Applies a patch to one cached reviews page.
 *
 * The row is matched by review id. Omitted fields stay. A row that no longer
 * matches the page filters is removed.
 *
 * @param page - Cached reviews page
 * @param filters - Filters that produced the page
 * @param input - Patch sent to the BFF, including the review id
 * @returns The page with that row patched, or the same page when the id is absent
 */
export function applyUpdateToReviewsPage(
  page: ReviewsPage,
  filters: NormalizedReviewListFilters,
  input: UpdateReviewInput,
): ReviewsPage {
  const { reviewId } = input

  return applyReviewWriteToPage(page, filters, (review) => review.id === reviewId, input)
}

/**
 * Applies an upsert to one cached reviews page.
 *
 * The row is matched by media id. An omitted body stays. Null or blank text
 * clears it. A row that no longer matches the page filters is removed. A media
 * id that is not on the page leaves the page as it was.
 *
 * @param page - Cached reviews page
 * @param filters - Filters that produced the page
 * @param input - Upsert sent to the BFF
 * @returns The page with the matching row patched, or the same page when nothing matched
 */
export function applyUpsertToReviewsPage(
  page: ReviewsPage,
  filters: NormalizedReviewListFilters,
  input: UpsertReviewInput,
): ReviewsPage {
  const { mediaId } = input

  return applyReviewWriteToPage(page, filters, (review) => mediaIdOf(review) === mediaId, input)
}

/**
 * Removes one review from a cached page.
 *
 * Pages that do not contain the id are returned unchanged, including their
 * totals. The filtered total drops by one when the row was on this page.
 *
 * @param page - Cached reviews page
 * @param reviewId - Review to remove
 * @returns The page without that row, or the same page when it was not present
 */
export function removeReviewFromPage(page: ReviewsPage, reviewId: number): ReviewsPage {
  const docs = page.docs.filter((review) => review.id !== reviewId)

  if (docs.length === page.docs.length) {
    return page
  }

  return replaceReviewDocs(page, docs, page.docs.length - docs.length)
}

// Copies the fields the write sent. An omitted field stays on the cached row.
function applyReviewFields(review: Review, patch: ReviewFieldPatch): Review {
  const { body, containsSpoilers, rating, visibility, watchedAt } = patch

  return {
    ...review,
    ...(rating !== undefined ? { rating } : {}),
    ...(body !== undefined ? { body: storedBody(body) } : {}),
    ...(containsSpoilers !== undefined ? { containsSpoilers } : {}),
    ...(visibility !== undefined ? { visibility } : {}),
    ...(watchedAt !== undefined ? { watchedAt: storedWatchedAt(watchedAt) } : {}),
  }
}

// Patches matching rows and drops any that no longer belong on this filtered page.
function applyReviewWriteToPage(
  page: ReviewsPage,
  filters: NormalizedReviewListFilters,
  matches: (review: Review) => boolean,
  patch: ReviewFieldPatch,
): ReviewsPage {
  const docs: Review[] = []
  let changed = false
  let removed = 0

  for (const review of page.docs) {
    if (!matches(review)) {
      docs.push(review)
      continue
    }

    changed = true
    const next = applyReviewFields(review, patch)

    if (!reviewMatchesFilters(next, filters)) {
      removed += 1
      continue
    }

    docs.push(next)
  }

  if (!changed) {
    return page
  }

  return replaceReviewDocs(page, docs, removed)
}

// True when every search word is a substring. An empty word from a repeated space matches anything.
function containsEveryWord(value: string, words: readonly string[]): boolean {
  const haystack = value.toLowerCase()

  return words.every((word) => haystack.includes(word))
}

// Unknown media stays. A known type that differs from the filter does not.
function matchesMediaType(review: Review, mediaType: MediaType | null): boolean {
  if (mediaType == null) {
    return true
  }

  const { media } = review

  if (typeof media !== 'object' || media == null) {
    return true
  }

  return media.mediaType === mediaType
}

// `null` when the title is not populated, so a search page does not drop a row it cannot check.
// Payload `like` splits on spaces and keeps a row when every word appears, in any order.
function matchesQuery(review: Review, q: string, written: boolean | null): boolean | null {
  const { media } = review

  if (typeof media !== 'object' || media == null) {
    return null
  }

  const { title } = media
  const words = searchWords(q)

  if (containsEveryWord(title, words)) {
    return true
  }

  if (written === true) {
    const { body } = review

    return typeof body === 'string' && containsEveryWord(body, words)
  }

  return false
}

// Media id from a populated title or a depth-0 relationship.
function mediaIdOf(review: Review): null | number {
  const { media } = review

  if (typeof media === 'number') {
    return media
  }

  if (typeof media === 'object' && media != null && typeof media.id === 'number') {
    return media.id
  }

  return null
}

// A new page with the filtered total reduced by the rows that left.
function replaceReviewDocs(page: ReviewsPage, docs: Review[], removed: number): ReviewsPage {
  const { limit, page: pageNumber, totalDocs: previousTotal } = page
  const totalDocs = Math.max(previousTotal - removed, 0)
  const totalPages = limit > 0 ? Math.max(1, Math.ceil(totalDocs / limit)) : 1

  return {
    ...page,
    docs,
    hasNextPage: pageNumber < totalPages,
    totalDocs,
    totalPages,
  }
}

// True when the row still belongs on a page loaded with these filters.
function reviewMatchesFilters(review: Review, filters: NormalizedReviewListFilters): boolean {
  const { mediaType, q, rating, written } = filters

  if (!matchesMediaType(review, mediaType)) {
    return false
  }

  if (rating != null && review.rating !== rating) {
    return false
  }

  if (written === true && !hasWrittenBody(review.body)) {
    return false
  }

  if (written === false && hasWrittenBody(review.body)) {
    return false
  }

  if (q) {
    const matched = matchesQuery(review, q, written)

    if (matched === false) {
      return false
    }
  }

  return true
}

// Words Payload ANDs for one `like` value. The split is a single space, matching the adapter.
function searchWords(q: string): string[] {
  return q
    .toLowerCase()
    .split(' ')
    .filter((word) => word.length > 0)
}

// Null and whitespace clear the body. Other text is stored trimmed, matching the write.
function storedBody(body: null | string): null | string {
  if (!hasWrittenBody(body) || body == null) {
    return null
  }

  return body.trim()
}

// Null and whitespace clear the watched date.
function storedWatchedAt(watchedAt: null | string): null | string {
  if (watchedAt == null) {
    return null
  }

  const trimmed = watchedAt.trim()

  return trimmed.length === 0 ? null : trimmed
}
