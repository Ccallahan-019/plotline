'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import type { RatingSummary } from '../services/rating-summary'
import type { RatingsSort, RatingsTableRow, RatingsTypeFilter } from '../services/ratings-page'
import type { ReviewsPage } from '../services/review-list'

import {
  hasRatingsListFilters,
  isDefaultRatingsListQuery,
  ratingsListQuery,
  ratingsPageAfterEmpty,
  toRatingsTableRows,
} from '../services/ratings-page'
import { useDeleteReview } from './use-delete-review'
import { useReviewSummary } from './use-review-summary'
import { useReviews } from './use-reviews'
import { useUpdateReview } from './use-update-review'

const RATINGS_SEARCH_DEBOUNCE_MS = 300

type PendingRatingRemoval = {
  reviewId: number
  title: string
}

type UseMyRatingsOptions = {
  initialReviews?: null | ReviewsPage
  initialSummary?: null | RatingSummary
}

/**
 * Filters, summary, and row actions for My Ratings.
 *
 * Summary totals ignore the list filters. Search waits briefly before it
 * changes the table, and a new search or type starts back at page 1. Removing
 * the last row on a later page steps back so the table does not sit on an empty
 * page. Changing stars patches that review. Clearing stars, or Remove rating,
 * deletes the row immediately unless a written body needs confirmation. A new
 * star change or delete waits until the one already in flight settles, so an
 * older response cannot overwrite it or restore a row that was removed.
 *
 * @param options.initialReviews - Server-prefetched first page, or null when that load failed
 * @param options.initialSummary - Server-prefetched unfiltered totals, or null when that load failed
 * @returns The table state and the handlers for filter, re-rate, and delete
 */
export function useMyRatings(options?: UseMyRatingsOptions) {
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [mediaType, setMediaTypeState] = useState<RatingsTypeFilter>('all')
  const [now] = useState(() => new Date())
  const [page, setPage] = useState(1)
  const [pendingRemoval, setPendingRemoval] = useState<null | PendingRatingRemoval>(null)
  const [query, setQuery] = useState('')
  const [sort, setSortState] = useState<RatingsSort>('recently-rated')
  const reviewWriteLock = useRef(false)
  const listQuery = ratingsListQuery({ mediaType, page, query: debouncedQuery, sort })
  const { initialReviews, initialSummary } = options ?? {}
  const reviewsQuery = useReviews(
    listQuery,
    isDefaultRatingsListQuery(listQuery) && initialReviews != null
      ? { initialData: initialReviews }
      : undefined,
  )
  const summaryQuery = useReviewSummary(
    initialSummary != null ? { initialData: initialSummary } : undefined,
  )
  const { isPending: isUpdatePending, mutate: updateRating } = useUpdateReview()
  const { isPending: isDeletePending, mutateAsync: deleteRating } = useDeleteReview()
  const { data: reviewsPage, isError: reviewsFailed, refetch: refetchReviews } = reviewsQuery
  const { data: summaryPage, isError: summaryFailed, refetch: refetchSummary } = summaryQuery
  const { docs, totalDocs, totalPages } =
    reviewsPage == null ? { docs: null, totalDocs: 0, totalPages: 1 } : reviewsPage
  const rows = docs == null ? null : toRatingsTableRows(docs)
  const correctedPage = reviewsPage == null ? page : ratingsPageAfterEmpty(page, reviewsPage)
  const isCorrectingPage = correctedPage !== page
  const reviewWritePending = isUpdatePending || isDeletePending

  useEffect(() => {
    if (!isCorrectingPage) {
      return
    }

    setPage(correctedPage)
  }, [correctedPage, isCorrectingPage])

  useEffect(() => {
    const trimmed = query.trim()

    if (trimmed === debouncedQuery) {
      return
    }

    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed)
      setPage(1)
    }, RATINGS_SEARCH_DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [debouncedQuery, query])

  function changeRating(reviewId: number, rating: number) {
    if (!beginReviewWrite(reviewWriteLock)) {
      return
    }

    updateRating(
      { rating, reviewId },
      {
        onError: () => {
          toast.error('Could not save rating', {
            description: 'There was an error saving this rating. Please try again.',
          })
        },
        onSettled: () => {
          releaseReviewWrite(reviewWriteLock)
        },
      },
    )
  }

  function confirmRemove() {
    if (pendingRemoval == null || reviewWriteLock.current) {
      return
    }

    const { reviewId, title } = pendingRemoval
    setPendingRemoval(null)
    removeRating(reviewId, title)
  }

  function handleRemovalOpenChange(open: boolean) {
    if (!open) {
      setPendingRemoval(null)
    }
  }

  function removeRating(reviewId: number, title: string) {
    if (!beginReviewWrite(reviewWriteLock)) {
      return
    }

    void deleteRating({ reviewId })
      .then(
        () => {
          toast.success('Rating removed', {
            description: `${title} is no longer rated.`,
          })
        },
        () => {
          toast.error('Could not remove rating', {
            description: 'There was an error removing this rating. Please try again.',
          })
        },
      )
      .finally(() => {
        releaseReviewWrite(reviewWriteLock)
      })
  }

  function requestRemove(row: RatingsTableRow) {
    const { hasWrittenReview, id, title } = row

    if (reviewWriteLock.current) {
      return
    }

    if (hasWrittenReview) {
      setPendingRemoval({ reviewId: id, title })
      return
    }

    removeRating(id, title)
  }

  function retryList() {
    void refetchReviews()
  }

  function retrySummary() {
    void refetchSummary()
  }

  function setMediaType(next: RatingsTypeFilter) {
    if (next === mediaType) {
      return
    }

    setMediaTypeState(next)
    setPage(1)
  }

  function setSort(next: RatingsSort) {
    if (next === sort) {
      return
    }

    setSortState(next)
    setPage(1)
  }

  return {
    changeRating,
    confirmRemove,
    handleRemovalOpenChange,
    hasFilters: hasRatingsListFilters({ mediaType, query: debouncedQuery }),
    isRemoving: isDeletePending,
    listIsError: reviewsFailed && reviewsPage == null,
    listIsLoading: (reviewsPage == null && !reviewsFailed) || isCorrectingPage,
    mediaType,
    now,
    page,
    pendingRemoval,
    query,
    requestRemove,
    retryList,
    retrySummary,
    reviewWritePending,
    rows,
    setMediaType,
    setPage,
    setQuery,
    setSort,
    sort,
    summary: summaryPage ?? null,
    summaryIsError: summaryFailed && summaryPage == null,
    summaryIsLoading: summaryPage == null && !summaryFailed,
    totalDocs,
    totalPages,
  }
}

// True when this call owns the single in-flight star change or delete.
function beginReviewWrite(lock: { current: boolean }): boolean {
  if (lock.current) {
    return false
  }

  lock.current = true

  return true
}

// Lets the next star change or delete start.
function releaseReviewWrite(lock: { current: boolean }) {
  lock.current = false
}
