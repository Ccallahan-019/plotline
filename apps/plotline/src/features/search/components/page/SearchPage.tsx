'use client'

import { Separator } from '@/components/ui/separator'
import { TitleBreadcrumbParentProvider } from '@/features/navigation/breadcrumbs/components/TitleBreadcrumbParentProvider'
import { cn } from '@/lib/utils'

import { useSearchMultiSelect } from '../../providers/SearchMultiSelectProvider'
import { SearchFilterBar } from '../filters/SearchFilterBar'
import { ResultsTitle } from '../results/ResultsTitle'
import { SearchResultGrid } from '../results/SearchResultGrid'
import { BrowseModeToggle } from './BrowseModeToggle'
import { IsFetchingIndicator } from './IsFetchingIndicator'
import { MediaTypeToggle } from './MediaTypeToggle'
import { SearchInputGroup } from './SearchInputGroup'
import { SearchMultiSelectToggle } from './SearchMultiSelectToggle'
import { SearchPagination } from './SearchPagination'
import { SearchSelectionBar } from './SearchSelectionBar'
import { SearchSortSelector } from './SearchSortSelector'

export function SearchPage() {
  const { selectedCount } = useSearchMultiSelect()

  return (
    <TitleBreadcrumbParentProvider href="/dashboard/search" label="Discover">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrowseModeToggle />
            <IsFetchingIndicator />
          </div>

          <MediaTypeToggle />
        </div>

        <Separator />

        <SearchInputGroup />
        <SearchFilterBar />

        <section
          className={cn('flex scroll-mt-6 flex-col gap-5', selectedCount > 0 && 'pb-20')}
          id="search-results"
        >
          <div className="flex flex-wrap-reverse items-center justify-between gap-x-3 gap-y-2">
            <ResultsTitle />
            <div className="flex flex-1 items-center justify-end gap-2">
              <SearchMultiSelectToggle />
              <SearchSortSelector />
            </div>
          </div>

          <SearchResultGrid />
          <SearchPagination />
        </section>
      </div>

      <SearchSelectionBar />
    </TitleBreadcrumbParentProvider>
  )
}
