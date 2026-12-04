'use client'

import { BookmarkPlus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

import { useAddToWatchlistsSheet } from '../../hooks/use-add-to-watchlists-sheet'
import { selectedTitlesLabel } from '../../services/selected-search-titles'
import { AddToWatchlistsSheetLists } from './AddToWatchlistsSheetLists'

export function AddToWatchlistsSheet() {
  const {
    addError,
    canSubmit,
    checkedIds,
    counts,
    countsRetrying,
    countsStatus,
    handleCheckedChange,
    handleOpenChange,
    handleRetry,
    isOpen,
    isSubmitting,
    listState,
    openSheet,
    selectedCount,
    submitAddTitles,
  } = useAddToWatchlistsSheet()

  return (
    <>
      <Button onClick={openSheet} type="button">
        Add to Watchlists
      </Button>
      <Sheet onOpenChange={handleOpenChange} open={isOpen}>
        <SheetContent side="right">
          <div className="inset-x-0">
            <SheetHeader className="pr-8">
              <div className="flex items-center gap-2">
                <BookmarkPlus className="size-4 text-primary" />
                <SheetTitle>Add to Watchlists</SheetTitle>
              </div>
              <SheetDescription>{selectedTitlesLabel(selectedCount)}</SheetDescription>
            </SheetHeader>
            <Separator />
          </div>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4">
            <AddToWatchlistsSheetLists
              checkedIds={checkedIds}
              counts={counts}
              countsRetrying={countsRetrying}
              countsStatus={countsStatus}
              listState={listState}
              onCheckedChange={handleCheckedChange}
              onRetry={handleRetry}
              rowsDisabled={isSubmitting}
              selectedCount={selectedCount}
            />
          </div>

          <SheetFooter>
            {addError ? <FieldError>{"Couldn't add these titles. Try again."}</FieldError> : null}
            <Button className="w-full" disabled={!canSubmit} onClick={submitAddTitles} type="button">
              {isSubmitting ? 'Adding…' : 'Add Titles'}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
