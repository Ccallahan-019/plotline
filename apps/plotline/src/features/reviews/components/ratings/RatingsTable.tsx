'use client'

import { Star } from 'lucide-react'

import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ShowIf } from '@/components/utils/ShowIf'
import { DashboardWidgetEmpty } from '@/features/dashboard/components/state/DashboardWidgetEmpty'
import { DashboardWidgetError } from '@/features/dashboard/components/state/DashboardWidgetError'
import { DashboardWidgetSkeleton } from '@/features/dashboard/components/state/DashboardWidgetSkeleton'
import { PaginationBar } from '@/features/media-grid/pagination/components/PaginationBar'

import type { RatingsTableRow } from '../../services/ratings-page'

import { ratingsEmptyState } from '../../services/ratings-page'
import { RatingsRow } from './RatingsRow'

type RatingsTableProps = {
  hasFilters: boolean
  isError: boolean
  isLoading: boolean
  now: Date
  onPageChange: (page: number) => void
  onRatingChange: (reviewId: number, rating: number) => void
  onRemove: (row: RatingsTableRow) => void
  onRetry: () => void
  page: number
  reviewWritePending: boolean
  rows: null | RatingsTableRow[]
  timeZone: null | string
  totalDocs: number
  totalPages: number
}

export function RatingsTable({
  hasFilters,
  isError,
  isLoading,
  now,
  onPageChange,
  onRatingChange,
  onRemove,
  onRetry,
  page,
  reviewWritePending,
  rows,
  timeZone,
  totalDocs,
  totalPages,
}: RatingsTableProps) {
  function handleRetry() {
    onRetry()
  }

  if (isLoading) {
    return <DashboardWidgetSkeleton className="h-80" />
  }

  if (isError) {
    return <DashboardWidgetError message="Couldn't load your ratings." onRetry={handleRetry} />
  }

  if (rows == null || rows.length === 0) {
    const { description, title } = ratingsEmptyState(hasFilters)

    return <DashboardWidgetEmpty description={description} icon={Star} title={title} />
  }

  return (
    <div className="flex flex-col gap-4" id="my-ratings-table">
      <div className="overflow-hidden rounded-md border">
        <Table aria-label="Your ratings" className="min-w-180">
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Your rating</TableHead>
              <TableHead>Community</TableHead>
              <TableHead>Rated</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <RatingsRow
                disabled={reviewWritePending}
                key={row.id}
                now={now}
                onRatingChange={onRatingChange}
                onRemove={onRemove}
                row={row}
                timeZone={timeZone}
              />
            ))}
          </TableBody>
        </Table>
      </div>
      <ShowIf condition={totalPages > 1}>
        <PaginationBar
          onPageChange={onPageChange}
          page={page}
          scrollTargetId="my-ratings-table"
          totalPages={totalPages}
          totalResults={totalDocs}
        />
      </ShowIf>
    </div>
  )
}
