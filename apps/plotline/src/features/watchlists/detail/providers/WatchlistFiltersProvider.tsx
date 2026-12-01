'use client'

import type { PropsWithChildren } from 'react'

import { WATCHLIST_FILTER_DEFINITIONS } from '@/features/media-grid/filters/definitions/default-registry'
import { useCatalogFilterContext } from '@/features/media-grid/filters/hooks/use-catalog-filter-context'
import { FilterErrorsProvider } from '@/features/media-grid/filters/providers/FilterErrorsProvider'
import { FilterRegistryProvider } from '@/features/media-grid/filters/providers/FilterRegistryProvider'
import { FiltersProvider } from '@/features/media-grid/filters/providers/FiltersProvider'
import { OpenStateProvider } from '@/providers/OpenStateProvider'

export function WatchlistFiltersProvider({ children }: PropsWithChildren) {
  const context = useCatalogFilterContext()

  return (
    <OpenStateProvider>
      <FiltersProvider definitions={WATCHLIST_FILTER_DEFINITIONS}>
        <FilterErrorsProvider>
          <FilterRegistryProvider context={context} definitions={WATCHLIST_FILTER_DEFINITIONS}>
            {children}
          </FilterRegistryProvider>
        </FilterErrorsProvider>
      </FiltersProvider>
    </OpenStateProvider>
  )
}
