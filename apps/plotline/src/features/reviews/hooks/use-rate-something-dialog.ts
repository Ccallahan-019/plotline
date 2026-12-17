'use client'

import type { Media } from '@plotline/payload-types'

import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import type { MediaDisplay } from '@/features/media-grid/types'

import { useLibraryItemsLookup } from '@/features/library/library-grid/hooks/use-library-items-lookup'
import { fetchLibraryItemByMediaId } from '@/features/library/library-grid/services/fetch-library-items'
import { useTmdbSearch } from '@/features/search/hooks/use-tmdb-search'
import { buildLibraryItemLookupByTmdb } from '@/features/search/services/build-library-item-lookup'
import { isBrowseRequestEnabled } from '@/features/search/services/search-filters'
import { toTitleSearchHits } from '@/features/search/services/to-title-search-hits'
import { DEFAULT_SEARCH_MEDIA_TYPE, type SearchMediaType } from '@/features/search/types'

import type { UpsertReviewInput } from '../services/parse-review-write'

import { postCatalogMediaUpsert } from '../services/fetch-catalog-media'
import {
  rateSomethingLibraryStatus,
  rateSomethingSaveCompletion,
  rateSomethingSearchState,
  type RateSomethingSelectionPhase,
  rateSomethingSelectionView,
  ratingsScoreLabel,
  toRateSomethingReviewInput,
  toRateSomethingRows,
} from '../services/ratings-page'
import { useUpsertReview } from './use-upsert-review'

type SelectedTitle = {
  display: MediaDisplay
  key: string
  media: Media | null
  phase: RateSomethingSelectionPhase
}

/**
 * Title search that saves a rating without adding a library row.
 *
 * Search runs while the dialog is open. Choosing a title upserts the catalog
 * row, then the stars save the rating. Stars stay hidden until the library
 * lookup succeeds, so a watch date is not skipped when that request fails.
 * The date itself is read from that title's library row, because the lookup
 * page is capped and sorts undated rows first. Saves run one at a time.
 * Closing the dialog does not cancel a save that already started. That save
 * still toasts, then closes the dialog only when it is still the one that
 * started the save. The dialog stays on My Ratings.
 *
 * @returns Search fields, the selected title, and the handlers that upsert and save
 */
export function useRateSomethingDialog() {
  const [isSaving, setIsSaving] = useState(false)
  const [mediaType, setMediaTypeState] = useState<SearchMediaType>(DEFAULT_SEARCH_MEDIA_TYPE)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [rating, setRating] = useState<null | number>(null)
  const [selection, setSelection] = useState<null | SelectedTitle>(null)
  const requestId = useRef(0)
  const saveId = useRef(0)
  const saveQueue = useRef(Promise.resolve())
  const savingRef = useRef(false)
  const sessionId = useRef(0)
  const search = useTmdbSearch(query, { enabled: open, mediaType })
  const libraryQuery = useLibraryItemsLookup({ enabled: open })
  const upsertReview = useUpsertReview()
  const {
    data: searchData,
    debouncedQuery: appliedQuery,
    isError: isSearchQueryError,
    isFetching: isSearchFetching,
  } = search
  const {
    data: libraryItems,
    isError: isLibraryError,
    isFetching: isLibraryFetching,
    refetch: refetchLibrary,
  } = libraryQuery
  const lookup = useMemo(
    () => buildLibraryItemLookupByTmdb(libraryItems ?? []),
    [libraryItems],
  )
  const trimmedQuery = query.trim()
  const canSearch = isBrowseRequestEnabled('search', trimmedQuery)
  const hits = useMemo(
    () => (canSearch ? toTitleSearchHits(searchData?.results ?? []) : []),
    [canSearch, searchData?.results],
  )
  const rows = useMemo(() => toRateSomethingRows(hits, lookup), [hits, lookup])
  const { isAwaitingResults, isSearchBusy, isSearchError } = rateSomethingSearchState({
    canSearch,
    debouncedQuery: appliedQuery,
    hitCount: hits.length,
    isError: isSearchQueryError,
    isFetching: isSearchFetching,
    query: trimmedQuery,
  })
  const libraryStatus = rateSomethingLibraryStatus({
    hasLibrary: libraryItems != null,
    isError: isLibraryError,
    isFetching: isLibraryFetching,
    open,
  })

  function clearSelection() {
    requestId.current += 1
    setRating(null)
    setSelection(null)
  }

  function close() {
    reset()
    setOpen(false)
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      reset()
    }

    setOpen(nextOpen)
  }

  function reset() {
    requestId.current += 1
    sessionId.current += 1

    // A reopened dialog can pick another title. The request already in flight still finishes.
    if (savingRef.current) {
      savingRef.current = false
      setIsSaving(false)
    } else {
      saveId.current += 1
      setIsSaving(false)
    }

    setMediaTypeState(DEFAULT_SEARCH_MEDIA_TYPE)
    setQuery('')
    setRating(null)
    setSelection(null)
  }

  function retryLibrary() {
    void refetchLibrary()
  }

  function retrySelection() {
    if (selection == null) {
      return
    }

    const { key } = selection

    void selectTitle(key)
  }

  async function saveRating(value: null | number) {
    if (selection == null || value == null || savingRef.current || libraryItems == null) {
      return
    }

    const { display, media, phase } = selection

    if (media == null || phase !== 'ready') {
      return
    }

    const save = saveId.current + 1
    const session = sessionId.current
    const { title } = display
    const { id: mediaId } = media
    saveId.current = save
    savingRef.current = true
    setIsSaving(true)
    setRating(value)
    let submitted = false

    try {
      const libraryItem = await fetchLibraryItemByMediaId(mediaId)

      // A newer save owns the write. This one has not been sent, so it stops quietly.
      if (saveId.current !== save) {
        return
      }

      const { lastWatchedAt } = libraryItem ?? {}
      const input: UpsertReviewInput = toRateSomethingReviewInput({
        lastWatchedAt,
        mediaId,
        rating: value,
      })

      submitted = true
      await enqueueSave(input)
      finishSave(save, session, 'success', title, value)
    } catch {
      if (!submitted && saveId.current !== save) {
        return
      }

      finishSave(save, session, 'error', title, value)
    }
  }

  // The finished request always toasts. Only the latest save in the same dialog session may close it.
  function finishSave(
    save: number,
    session: number,
    outcome: 'error' | 'success',
    title: string,
    value: number,
  ) {
    const { closeDialog, releaseLock } = rateSomethingSaveCompletion(
      { saveId: save, sessionId: session },
      { saveId: saveId.current, sessionId: sessionId.current },
    )

    if (releaseLock) {
      releaseSave()
    }

    if (outcome === 'error') {
      if (releaseLock) {
        setRating(null)
      }

      toast.error('Could not save rating', {
        description: 'There was an error saving this rating. Please try again.',
      })
      return
    }

    toast.success('Rating saved', {
      description: `${title} is rated ${ratingsScoreLabel(value)}.`,
    })

    if (closeDialog) {
      close()
    }
  }

  function releaseSave() {
    savingRef.current = false
    setIsSaving(false)
  }

  // Later saves wait until the previous request settles, so an older score cannot land last.
  function enqueueSave(input: UpsertReviewInput) {
    const result = saveQueue.current.then(() => upsertReview.mutateAsync(input))

    saveQueue.current = result.then(
      () => undefined,
      () => undefined,
    )

    return result
  }

  async function selectTitle(key: string) {
    const row = rows.find((item) => item.key === key)

    if (row == null || savingRef.current) {
      return
    }

    const { display } = row
    const { mediaType: selectedType, tmdbId } = display

    if (tmdbId == null) {
      return
    }

    const request = requestId.current + 1
    requestId.current = request
    setRating(null)
    setSelection({ display, key, media: null, phase: 'loading' })

    try {
      const media = await postCatalogMediaUpsert({ mediaType: selectedType, tmdbId })

      if (requestId.current !== request) {
        return
      }

      setSelection({ display, key, media, phase: 'ready' })
    } catch {
      if (requestId.current !== request) {
        return
      }

      setSelection({ display, key, media: null, phase: 'error' })
    }
  }

  function setMediaType(next: SearchMediaType) {
    setMediaTypeState(next)
    clearSelection()
  }

  const selectionPhase = selection?.phase
  const canRate =
    selectionPhase != null &&
    rateSomethingSelectionView({ libraryStatus, phase: selectionPhase }) === 'ready' &&
    !isSaving

  return {
    canRate,
    canSearch,
    clearSelection,
    handleOpenChange,
    isAwaitingResults,
    isSaving,
    isSearchBusy,
    isSearchError,
    libraryStatus,
    mediaType,
    open,
    query,
    rating,
    retryLibrary,
    retrySelection,
    rows,
    saveRating,
    selection,
    selectTitle,
    setMediaType,
    setQuery,
  }
}
