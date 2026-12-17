'use client'

import { PageHeading } from '@/components/pages/PageHeading'
import { useClientTimeZone } from '@/features/dashboard/hooks/use-client-time-zone'

import type { RatingSummary } from '../../services/rating-summary'
import type { ReviewsPage } from '../../services/review-list'

import { useMyRatings } from '../../hooks/use-my-ratings'
import { RateSomethingDialog } from './RateSomethingDialog'
import { RatingsFilters } from './RatingsFilters'
import { RatingsSummaryCards } from './RatingsSummaryCards'
import { RatingsTable } from './RatingsTable'
import { RemoveRatingDialog } from './RemoveRatingDialog'

type MyRatingsPageProps = {
  initialReviews: null | ReviewsPage
  initialSummary: null | RatingSummary
}

export function MyRatingsPage({ initialReviews, initialSummary }: MyRatingsPageProps) {
  const {
    changeRating,
    confirmRemove,
    handleRemovalOpenChange,
    hasFilters,
    isRemoving,
    listIsError,
    listIsLoading,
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
    summary,
    summaryIsError,
    summaryIsLoading,
    totalDocs,
    totalPages,
  } = useMyRatings({ initialReviews, initialSummary })
  const timeZone = useClientTimeZone()
  const removalTitle = pendingRemoval?.title ?? ''

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        description="Every title you've rated, against how everyone else rated it."
        title="My ratings"
      >
        <RateSomethingDialog />
      </PageHeading>
      <RatingsSummaryCards
        isError={summaryIsError}
        isLoading={summaryIsLoading}
        onRetry={retrySummary}
        summary={summary}
      />
      <RatingsFilters
        mediaType={mediaType}
        onMediaTypeChange={setMediaType}
        onQueryChange={setQuery}
        onSortChange={setSort}
        query={query}
        sort={sort}
      />
      <RatingsTable
        hasFilters={hasFilters}
        isError={listIsError}
        isLoading={listIsLoading}
        now={now}
        onPageChange={setPage}
        onRatingChange={changeRating}
        onRemove={requestRemove}
        onRetry={retryList}
        page={page}
        reviewWritePending={reviewWritePending}
        rows={rows}
        timeZone={timeZone}
        totalDocs={totalDocs}
        totalPages={totalPages}
      />
      <RemoveRatingDialog
        isRemoving={isRemoving}
        onConfirm={confirmRemove}
        onOpenChange={handleRemovalOpenChange}
        open={pendingRemoval != null}
        title={removalTitle}
      />
    </div>
  )
}
