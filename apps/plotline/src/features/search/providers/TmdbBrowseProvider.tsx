'use client'

import { TmdbSearchResponse } from '@plotline/shared/tmdb'
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

import { useFilters } from '@/features/media-grid/filters/providers/FiltersProvider'
import {
  browsablePageCount,
  capTmdbBrowseTotals,
  TMDB_MAX_BROWSE_PAGE,
} from '@/features/search/services/cap-tmdb-browse-totals'
import { discoverFiltersForCertificationList } from '@/features/search/services/certification-filter'
import { isBrowseRequestEnabled } from '@/features/search/services/search-filters'
import { getErrorMessage } from '@/utils/get-error-message'

import { useTmdbBrowse as useTmdbBrowseHook } from '../hooks/use-tmdb-browse'
import { useTmdbMovieCertifications } from '../hooks/use-tmdb-movie-certifications'
import { useBrowseMode } from './BrowseModeProvider'
import { useMediaType } from './MediaTypeProvider'
import { useSearchSort } from './SearchSortProvider'

type TmdbBrowseContextValue = {
  errorMessage: null | string
  handleClearQuery: () => void
  isFetching: boolean
  isInitialLoading: boolean
  page: number
  query: string
  searchResults: TmdbSearchResponse | undefined
  setPage: (page: number) => void
  setQuery: (query: string) => void
  showPrompt: boolean
  totalPages: number
}

const TmdbBrowseContext = createContext<null | TmdbBrowseContextValue>(null)

export function TmdbBrowseProvider({ children }: PropsWithChildren) {
  const { mode } = useBrowseMode()
  const { mediaType } = useMediaType()
  const { appliedFilters } = useFilters()
  const { sort } = useSearchSort()
  const { certifications, isListReady } = useTmdbMovieCertifications(mediaType === 'movie')
  const browseFilters = discoverFiltersForCertificationList(
    appliedFilters,
    mediaType === 'movie' ? certifications : [],
    mediaType !== 'movie' || isListReady,
  )

  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const trimmedQuery = query.trim()
  const showPrompt = !isBrowseRequestEnabled(mode, trimmedQuery)
  const isDiscoverMode = mode === 'discover'

  const browsePage = Math.min(page, TMDB_MAX_BROWSE_PAGE)

  const { data, error, isFetching, isLoading } = useTmdbBrowseHook(trimmedQuery, {
    filters: browseFilters,
    mediaType,
    mode,
    page: browsePage,
    sort,
  })
  const loadedPageCount = data
    ? browsablePageCount(capTmdbBrowseTotals(data).total_pages)
    : TMDB_MAX_BROWSE_PAGE

  // Adjusted during render: the results can report fewer pages than the current one.
  if (page > loadedPageCount) {
    setPage(loadedPageCount)
  }

  const setPageCallback = useCallback(
    (nextPage: number) => {
      const maxPage = data
        ? browsablePageCount(capTmdbBrowseTotals(data).total_pages)
        : TMDB_MAX_BROWSE_PAGE

      if (nextPage > maxPage) {
        return
      }

      setPage(Math.max(1, nextPage))
    },
    [data],
  )

  const setQueryCallback = useCallback(
    (nextQuery: string) => {
      setQuery(nextQuery)
      setPage(1)
    },
    [setPage],
  )

  const handleClearQuery = () => {
    setQuery('')
  }

  const errorMessage = getErrorMessage(error)
  const searchResults = showPrompt || data == null ? undefined : capTmdbBrowseTotals(data)
  const totalPages = searchResults?.total_pages ?? 1
  const isInitialLoading = isLoading && !data

  const value: TmdbBrowseContextValue = {
    errorMessage,
    handleClearQuery,
    isFetching,
    isInitialLoading,
    page: browsePage,
    query,
    searchResults,
    setPage: setPageCallback,
    setQuery: setQueryCallback,
    showPrompt,
    totalPages,
  }

  useEffect(() => {
    if (isDiscoverMode) {
      setQuery('')
    }
  }, [isDiscoverMode])

  return <TmdbBrowseContext.Provider value={value}>{children}</TmdbBrowseContext.Provider>
}

export function useTmdbBrowse() {
  const context = useContext(TmdbBrowseContext)
  if (!context) {
    throw new Error('useTmdbBrowse must be used within a TmdbBrowseProvider')
  }
  return context
}
