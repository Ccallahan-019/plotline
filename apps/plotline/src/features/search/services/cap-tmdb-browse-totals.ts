import type { TmdbSearchResponse } from '@plotline/shared/tmdb'

/** Last discover or search page TMDB will serve. Later pages return status code 22. */
export const TMDB_MAX_BROWSE_PAGE = 500

/** Titles on each TMDB browse page. */
export const TMDB_BROWSE_PAGE_SIZE = 20

/**
 * Last page the browse UI may request for a reported total.
 *
 * An empty catalog reports `total_pages` of 0. Page 1 is still a valid request
 * for that response, so a reset to page 1 is not rejected.
 *
 * @param totalPages - `total_pages` from a browse response, after the page cap
 * @returns A page count from 1 through the TMDB maximum
 */
export function browsablePageCount(totalPages: number): number {
  return Math.min(Math.max(totalPages, 1), TMDB_MAX_BROWSE_PAGE)
}

/**
 * Browse totals the UI can page through.
 *
 * TMDB rejects any page above 500. A larger catalog is reported as 20,001 results
 * and 1,001 pages, and that extra page is not fetchable. Pages 1–500 are full
 * whenever the reported page count exceeds the cap, so the visible total is 10,000.
 *
 * @param response - One TMDB search or discover page
 * @returns The same page, with totals limited to the fetchable window
 */
export function capTmdbBrowseTotals(response: TmdbSearchResponse): TmdbSearchResponse {
  const { total_pages } = response

  if (total_pages <= TMDB_MAX_BROWSE_PAGE) {
    return response
  }

  return {
    ...response,
    total_pages: TMDB_MAX_BROWSE_PAGE,
    total_results: TMDB_MAX_BROWSE_PAGE * TMDB_BROWSE_PAGE_SIZE,
  }
}

// True when `page` is a whole number inside the browse window TMDB will serve.
export function isBrowsableTmdbPage(page: number): boolean {
  return Number.isInteger(page) && page >= 1 && page <= TMDB_MAX_BROWSE_PAGE
}
