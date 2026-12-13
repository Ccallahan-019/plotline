'use client'

import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'

import { useSearchMultiSelect } from '../../providers/SearchMultiSelectProvider'
import {
  searchSelectionBarInsetClass,
  selectedTitlesLabel,
} from '../../services/selected-search-titles'
import { AddToWatchlistsSheet } from './AddToWatchlistsSheet'

export function SearchSelectionBar() {
  const { clearSelection, selectedCount } = useSearchMultiSelect()
  const { isMobile, state } = useSidebar()

  function handleClear() {
    clearSelection()
  }

  if (selectedCount === 0) {
    return null
  }

  return (
    // z-40 sits above the page and under sheets (z-50).
    <div
      className={cn(
        'fixed right-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur transition-[left] duration-200 ease-linear supports-backdrop-filter:bg-background/80',
        searchSelectionBarInsetClass({ isMobile, sidebarState: state }),
      )}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
        <p className="min-w-0 text-sm font-medium">{selectedTitlesLabel(selectedCount)}</p>
        <div className="flex shrink-0 items-center gap-2">
          <Button onClick={handleClear} type="button" variant="outline">
            Clear
          </Button>
          <AddToWatchlistsSheet />
        </div>
      </div>
    </div>
  )
}
