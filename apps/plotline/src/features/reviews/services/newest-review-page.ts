import type { Review } from '@plotline/payload-types'

import type { ReviewsPage } from './review-list'

/** A half-open window into the dated or undated review set, as an offset and a count. */
export type NewestReviewSlice = {
  count: number
  start: number
}

type NewestReviewPageWindows = {
  dated: NewestReviewSlice | null
  totalDocs: number
  undated: NewestReviewSlice | null
}

/**
 * One reviews page with dated rows before undated rows.
 *
 * An empty list still reports one page, matching Payload's empty find result.
 *
 * @param options.datedDocs - Rows that have a watch date, already newest-first
 * @param options.page - 1-based page
 * @param options.pageSize - Rows requested
 * @param options.totalDocs - Dated plus undated reviews for the active filters
 * @param options.undatedDocs - Rows with no watch date, already recently-rated
 * @returns The page the list route returns
 */
export function assembleNewestReviewsPage(options: {
  datedDocs: readonly Review[]
  page: number
  pageSize: number
  totalDocs: number
  undatedDocs: readonly Review[]
}): ReviewsPage {
  const { datedDocs, page, pageSize, totalDocs, undatedDocs } = options
  const totalPages = pageSize > 0 && totalDocs > 0 ? Math.ceil(totalDocs / pageSize) : 1

  return {
    docs: [...datedDocs, ...undatedDocs],
    hasNextPage: totalPages > page,
    limit: pageSize,
    page,
    totalDocs,
    totalPages,
  }
}

/**
 * Dated and undated ranges for one newest-first page.
 *
 * Reviews with a watch date come first. Reviews with no watch date follow.
 * A range is null when this page does not include that set.
 *
 * @param options.datedTotal - Reviews with a watch date
 * @param options.page - 1-based page
 * @param options.pageSize - Rows on the page
 * @param options.undatedTotal - Reviews with no watch date
 * @returns The two ranges and the combined total
 */
export function newestReviewPageWindows(options: {
  datedTotal: number
  page: number
  pageSize: number
  undatedTotal: number
}): NewestReviewPageWindows {
  const { datedTotal, page, pageSize, undatedTotal } = options
  const totalDocs = datedTotal + undatedTotal
  const start = (page - 1) * pageSize

  if (pageSize <= 0 || start >= totalDocs || start < 0) {
    return { dated: null, totalDocs, undated: null }
  }

  const end = Math.min(start + pageSize, totalDocs)
  const datedEnd = Math.min(end, datedTotal)
  const dated = start < datedTotal ? { count: datedEnd - start, start } : null
  const undatedStart = Math.max(start - datedTotal, 0)
  const undatedEnd = Math.max(end - datedTotal, 0)
  const undated =
    undatedEnd > undatedStart ? { count: undatedEnd - undatedStart, start: undatedStart } : null

  return { dated, totalDocs, undated }
}
