import { describe, expect, it } from 'vitest'

import { assembleNewestReviewsPage, newestReviewPageWindows } from '../newest-review-page'

describe('newestReviewPageWindows', () => {
  it('fills the page from dated reviews when there are enough', () => {
    expect(
      newestReviewPageWindows({ datedTotal: 150, page: 1, pageSize: 100, undatedTotal: 10 }),
    ).toEqual({
      dated: { count: 100, start: 0 },
      totalDocs: 160,
      undated: null,
    })
  })

  it('continues a page into the undated reviews', () => {
    expect(
      newestReviewPageWindows({ datedTotal: 150, page: 2, pageSize: 100, undatedTotal: 80 }),
    ).toEqual({
      dated: { count: 50, start: 100 },
      totalDocs: 230,
      undated: { count: 50, start: 0 },
    })
  })

  it('reads an undated page from the offset past the dated reviews', () => {
    expect(
      newestReviewPageWindows({ datedTotal: 30, page: 2, pageSize: 100, undatedTotal: 200 }),
    ).toEqual({
      dated: null,
      totalDocs: 230,
      undated: { count: 100, start: 70 },
    })
  })

  it('returns no rows past the end, and an empty list stays one page', () => {
    expect(
      newestReviewPageWindows({ datedTotal: 0, page: 5, pageSize: 100, undatedTotal: 10 }),
    ).toEqual({
      dated: null,
      totalDocs: 10,
      undated: null,
    })

    expect(
      assembleNewestReviewsPage({
        datedDocs: [],
        page: 1,
        pageSize: 100,
        totalDocs: 0,
        undatedDocs: [],
      }),
    ).toMatchObject({ docs: [], hasNextPage: false, totalDocs: 0, totalPages: 1 })
  })
})
