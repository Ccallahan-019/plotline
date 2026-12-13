'use client'

import type { Watchlist } from '@plotline/payload-types'

import { Fragment } from 'react'

import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { FieldDescription } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'

import type {
  AddToWatchlistsListState,
  OverlapCountsStatus,
} from '../../services/add-to-watchlists-sheet'

import { AddToWatchlistsSheetSection } from './AddToWatchlistsSheetSection'

type AddToWatchlistsSheetListsProps = {
  checkedIds: ReadonlySet<number>
  counts: ReadonlyMap<number, number>
  countsRetrying: boolean
  countsStatus: OverlapCountsStatus
  listState: AddToWatchlistsListState<Watchlist>
  onCheckedChange: (watchlistId: number, checked: boolean) => void
  onRetry: () => void
  rowsDisabled: boolean
  selectedCount: number
}

export function AddToWatchlistsSheetLists({
  checkedIds,
  counts,
  countsRetrying,
  countsStatus,
  listState,
  onCheckedChange,
  onRetry,
  rowsDisabled,
  selectedCount,
}: AddToWatchlistsSheetListsProps) {
  if (listState.status === 'loading') {
    return <AddToWatchlistsSheetLoading />
  }

  if (listState.status === 'error') {
    return <AddToWatchlistsSheetError isRetrying={listState.isRetrying} onRetry={onRetry} />
  }

  if (listState.status === 'empty') {
    return <AddToWatchlistsSheetEmpty />
  }

  const { sections } = listState

  return (
    <div className="flex flex-col gap-5">
      {countsStatus === 'error' ? (
        <AddToWatchlistsCountsError isRetrying={countsRetrying} onRetry={onRetry} />
      ) : null}
      {sections.map((section, index) => {
        const { lists, title } = section

        return (
          <Fragment key={title}>
            {index > 0 ? <Separator /> : null}
            <AddToWatchlistsSheetSection
              checkedIds={checkedIds}
              counts={counts}
              lists={lists}
              onCheckedChange={onCheckedChange}
              rowsDisabled={rowsDisabled}
              selectedCount={selectedCount}
              title={title}
            />
          </Fragment>
        )
      })}
    </div>
  )
}

function AddToWatchlistsCountsError({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean
  onRetry: () => void
}) {
  function handleRetry() {
    onRetry()
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <FieldDescription role="status">
        {"Couldn't check which titles are already on these lists."}
      </FieldDescription>
      <Button disabled={isRetrying} onClick={handleRetry} size="sm" type="button" variant="outline">
        {isRetrying ? 'Loading...' : 'Try Again'}
      </Button>
    </div>
  )
}

function AddToWatchlistsSheetEmpty() {
  return (
    <Empty className="p-2">
      <EmptyHeader>
        <EmptyTitle>No watchlists yet</EmptyTitle>
        <EmptyDescription>Lists you create will show up here.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

function AddToWatchlistsSheetError({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean
  onRetry: () => void
}) {
  function handleRetry() {
    onRetry()
  }

  return (
    <Empty className="p-2">
      <EmptyHeader>
        <EmptyTitle>{"Couldn't load watchlists"}</EmptyTitle>
        <EmptyDescription>The lists could not be loaded.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button
          disabled={isRetrying}
          onClick={handleRetry}
          size="sm"
          type="button"
          variant="outline"
        >
          {isRetrying ? 'Loading...' : 'Try Again'}
        </Button>
      </EmptyContent>
    </Empty>
  )
}

function AddToWatchlistsSheetLoading() {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <Spinner />
      Loading watchlists…
    </div>
  )
}
