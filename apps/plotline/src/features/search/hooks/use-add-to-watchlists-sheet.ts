'use client'

import { useMemo, useState } from 'react'

import { useWatchlists } from '@/features/watchlists/hooks/use-watchlists'
import { getErrorMessage } from '@/utils/get-error-message'

import { useSearchMultiSelect } from '../providers/SearchMultiSelectProvider'
import {
  addToWatchlistsSelectionError,
  overlapCountsForSelection,
  overlapCountsStatus,
  selectedLibraryItemIds,
  setWatchlistChecked,
  toAddTitlesToWatchlistsInput,
  toAddToWatchlistsListState,
} from '../services/add-to-watchlists-sheet'
import { useAddTitlesToWatchlists } from './use-add-titles-to-watchlists'
import { useWatchlistMembershipCounts } from './use-watchlist-membership-counts'

type SheetOpenChangeDetails = {
  cancel: () => void
}

/**
 * Watchlists, overlap hints, and submit state for the add-to-watchlists sheet.
 *
 * Watchlists load when the selection bar mounts so the list is ready when the
 * sheet opens. Overlap counts load while the sheet is open, and only for
 * selected titles that already have a library item. Until that query has data,
 * hints stay hidden. A failed refetch keeps the last lists and counts. A load
 * that never succeeded stays on its error while it is retried. Add Titles stays
 * disabled until a list is checked, while the add is in flight, and when the
 * selection is over the title cap or the title and list pair cap. Success clears
 * the search selection, which closes the bar and the sheet.
 *
 * @returns Sheet state, list rows, and the actions the sheet renders
 * @throws When called outside `SearchMultiSelectProvider`
 */
export function useAddToWatchlistsSheet() {
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<number>>(() => new Set())
  const [isOpen, setIsOpen] = useState(false)
  const { clearSelection, selectedCount, selectedTitles } = useSearchMultiSelect()
  const watchlistsQuery = useWatchlists()
  const libraryItemIds = useMemo(() => selectedLibraryItemIds(selectedTitles), [selectedTitles])
  const countsQuery = useWatchlistMembershipCounts(libraryItemIds, { enabled: isOpen })
  const addTitlesMutation = useAddTitlesToWatchlists({
    onSuccess: clearSelection,
  })

  const { data, errorUpdateCount, isFetching, isPending } = watchlistsQuery
  const listState = useMemo(
    () =>
      toAddToWatchlistsListState({
        data,
        errorUpdateCount,
        isFetching,
        isPending,
      }),
    [data, errorUpdateCount, isFetching, isPending],
  )
  const countsData = countsQuery.data
  const countsHaveData = countsData != null
  // `isError` clears while a query with no data refetches. The error count does not.
  const countsFailed = countsQuery.errorUpdateCount > 0 && !countsHaveData
  const countsStatus = overlapCountsStatus(libraryItemIds, countsFailed, countsHaveData)
  const isSubmitting = addTitlesMutation.isPending
  const selectionError = addToWatchlistsSelectionError(selectedCount, checkedIds.size)
  const canSubmit =
    listState.status === 'ready' && checkedIds.size > 0 && !isSubmitting && selectionError == null

  function handleCheckedChange(watchlistId: number, checked: boolean) {
    setCheckedIds((current) => setWatchlistChecked(current, watchlistId, checked))

    if (addTitlesMutation.isError) {
      addTitlesMutation.reset()
    }
  }

  function handleOpenChange(nextOpen: boolean, eventDetails?: SheetOpenChangeDetails) {
    if (!nextOpen && isSubmitting) {
      eventDetails?.cancel()
      return
    }

    setIsOpen(nextOpen)

    if (!nextOpen) {
      setCheckedIds(new Set())
      addTitlesMutation.reset()
    }
  }

  function handleRetry() {
    void watchlistsQuery.refetch()

    // `refetch` ignores `enabled`, so only retry a count query that actually failed.
    if (countsStatus === 'error') {
      void countsQuery.refetch()
    }
  }

  function openSheet() {
    setIsOpen(true)
  }

  function submitAddTitles() {
    if (!canSubmit) {
      return
    }

    addTitlesMutation.mutate(toAddTitlesToWatchlistsInput(selectedTitles, [...checkedIds]))
  }

  return {
    addError: addTitlesMutation.isError,
    addErrorMessage: getErrorMessage(addTitlesMutation.error),
    canSubmit,
    checkedIds,
    counts: overlapCountsForSelection(libraryItemIds, countsData),
    countsRetrying: countsFailed && countsQuery.isFetching,
    countsStatus,
    handleCheckedChange,
    handleOpenChange,
    handleRetry,
    isOpen,
    isSubmitting,
    listState,
    openSheet,
    selectedCount,
    selectionError,
    submitAddTitles,
  }
}
