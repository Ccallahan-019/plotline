'use client'

import { ListFilter } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { useFilterErrors } from '@/features/media-grid/filters/providers/FilterErrorsProvider'
import { useFilters } from '@/features/media-grid/filters/providers/FiltersProvider'

export function WatchlistMembershipsFilteredEmpty() {
  const { clearAll } = useFilters()
  const { clearErrors } = useFilterErrors()

  function handleClearFilters() {
    clearAll()
    clearErrors()
  }

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ListFilter />
        </EmptyMedia>
        <EmptyTitle>No matching titles</EmptyTitle>
        <EmptyDescription>
          Nothing on this list matches these filters. Clear them to see every title.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={handleClearFilters} type="button" variant="outline">
          Clear filters
        </Button>
      </EmptyContent>
    </Empty>
  )
}
