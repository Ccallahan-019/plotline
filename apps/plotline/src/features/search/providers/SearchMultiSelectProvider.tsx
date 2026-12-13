'use client'

import { createContext, type PropsWithChildren, useCallback, useContext, useMemo, useState } from 'react'

import {
  type SelectedSearchTitle,
  setSelectedSearchTitle,
  toggleSelectedSearchTitle,
} from '../services/selected-search-titles'

type SearchMultiSelectContextValue = {
  clearSelection: () => void
  enabled: boolean
  isSelected: (key: string) => boolean
  selectedCount: number
  selectedTitles: readonly SelectedSearchTitle[]
  setEnabled: (enabled: boolean) => void
  setTitleSelected: (title: SelectedSearchTitle, selected: boolean) => void
  toggleTitle: (title: SelectedSearchTitle) => void
}

const SearchMultiSelectContext = createContext<null | SearchMultiSelectContextValue>(null)

// Multi-select mode and the titles chosen across search result pages.
export function SearchMultiSelectProvider({ children }: PropsWithChildren) {
  const [enabled, setEnabledState] = useState(false)
  const [titles, setTitles] = useState<ReadonlyMap<string, SelectedSearchTitle>>(() => new Map())

  const clearSelection = useCallback(() => {
    setTitles((current) => (current.size === 0 ? current : new Map()))
  }, [])

  const setEnabled = useCallback((nextEnabled: boolean) => {
    setEnabledState(nextEnabled)

    if (!nextEnabled) {
      setTitles((current) => (current.size === 0 ? current : new Map()))
    }
  }, [])

  const setTitleSelected = useCallback((title: SelectedSearchTitle, selected: boolean) => {
    setTitles((current) => setSelectedSearchTitle(current, title, selected))
  }, [])

  const toggleTitle = useCallback((title: SelectedSearchTitle) => {
    setTitles((current) => toggleSelectedSearchTitle(current, title))
  }, [])

  const isSelected = useCallback((key: string) => titles.has(key), [titles])
  const selectedTitles = useMemo(() => [...titles.values()], [titles])

  const value = useMemo(
    (): SearchMultiSelectContextValue => ({
      clearSelection,
      enabled,
      isSelected,
      selectedCount: titles.size,
      selectedTitles,
      setEnabled,
      setTitleSelected,
      toggleTitle,
    }),
    [
      clearSelection,
      enabled,
      isSelected,
      selectedTitles,
      setEnabled,
      setTitleSelected,
      titles.size,
      toggleTitle,
    ],
  )

  return (
    <SearchMultiSelectContext.Provider value={value}>{children}</SearchMultiSelectContext.Provider>
  )
}

/**
 * Multi-select mode and the titles chosen on the search page.
 *
 * The selection survives paging, search, and filter changes. Turning the mode
 * off clears it. Clear empties the set and leaves the mode on.
 *
 * @returns Whether multi-select is on, the selected titles, and the actions that change them
 * @throws When called outside `SearchMultiSelectProvider`
 */
export function useSearchMultiSelect() {
  const context = useContext(SearchMultiSelectContext)

  if (!context) {
    throw new Error('useSearchMultiSelect must be used within a SearchMultiSelectProvider')
  }

  return context
}
