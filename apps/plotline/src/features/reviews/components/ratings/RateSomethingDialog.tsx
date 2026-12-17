'use client'

import { Plus } from 'lucide-react'
import { type ReactNode } from 'react'

import type { MediaDisplay } from '@/features/media-grid/types'
import type { SearchMediaType } from '@/features/search/types'

import { MediaPoster } from '@/components/media/MediaPoster'
import { InlineRating } from '@/components/ratings/InlineRating'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import { ShowIf } from '@/components/utils/ShowIf'
import { TitleSearchMediaTypeToggle } from '@/features/search/components/title-search/TitleSearchMediaTypeToggle'
import { TitleSearchQueryField } from '@/features/search/components/title-search/TitleSearchQueryField'
import { TitleSearchResultList } from '@/features/search/components/title-search/TitleSearchResultList'
import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

import type { RateSomethingRow } from '../../services/ratings-page'

import { useRateSomethingDialog } from '../../hooks/use-rate-something-dialog'
import {
  type RateSomethingLibraryStatus,
  rateSomethingSelectionDetail,
  type RateSomethingSelectionPhase,
  type RateSomethingSelectionView,
  rateSomethingSelectionView,
  ratingsScoreLabel,
} from '../../services/ratings-page'

type ChosenTitle = {
  display: MediaDisplay
  phase: RateSomethingSelectionPhase
}

type RateSomethingBodyProps = {
  canRate: boolean
  canSearch: boolean
  isAwaitingResults: boolean
  isSaving: boolean
  isSearchBusy: boolean
  isSearchError: boolean
  libraryStatus: RateSomethingLibraryStatus
  mediaType: SearchMediaType
  onChooseAnother: () => void
  onMediaTypeChange: (mediaType: SearchMediaType) => void
  onQueryChange: (query: string) => void
  onRatingChange: (value: null | number) => void
  onRetry: () => void
  onRetryLibrary: () => void
  onSelect: (key: string) => void
  query: string
  rating: null | number
  rows: RateSomethingRow[]
  selection: ChosenTitle | null
}

type RateSomethingSearchProps = {
  canSearch: boolean
  isAwaitingResults: boolean
  isSearchBusy: boolean
  isSearchError: boolean
  mediaType: SearchMediaType
  onMediaTypeChange: (mediaType: SearchMediaType) => void
  onQueryChange: (query: string) => void
  onSelect: (key: string) => void
  query: string
  rows: RateSomethingRow[]
}

type RateSomethingSelectionProps = {
  canRate: boolean
  display: MediaDisplay
  isSaving: boolean
  libraryStatus: RateSomethingLibraryStatus
  onChooseAnother: () => void
  onRatingChange: (value: null | number) => void
  onRetry: () => void
  onRetryLibrary: () => void
  phase: RateSomethingSelectionPhase
  rating: null | number
}

export function RateSomethingDialog() {
  const {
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
  } = useRateSomethingDialog()

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        <Plus data-icon="inline-start" />
        Rate a Title
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>Rate a Title</DialogTitle>
          <DialogDescription>Search for a film or series to give it a rating.</DialogDescription>
        </DialogHeader>
        <RateSomethingBody
          canRate={canRate}
          canSearch={canSearch}
          isAwaitingResults={isAwaitingResults}
          isSaving={isSaving}
          isSearchBusy={isSearchBusy}
          isSearchError={isSearchError}
          libraryStatus={libraryStatus}
          mediaType={mediaType}
          onChooseAnother={clearSelection}
          onMediaTypeChange={setMediaType}
          onQueryChange={setQuery}
          onRatingChange={saveRating}
          onRetry={retrySelection}
          onRetryLibrary={retryLibrary}
          onSelect={selectTitle}
          query={query}
          rating={rating}
          rows={rows}
          selection={selection}
        />
      </DialogContent>
    </Dialog>
  )
}

function RateSomethingBody({
  canRate,
  canSearch,
  isAwaitingResults,
  isSaving,
  isSearchBusy,
  isSearchError,
  libraryStatus,
  mediaType,
  onChooseAnother,
  onMediaTypeChange,
  onQueryChange,
  onRatingChange,
  onRetry,
  onRetryLibrary,
  onSelect,
  query,
  rating,
  rows,
  selection,
}: RateSomethingBodyProps) {
  if (selection == null) {
    return (
      <RateSomethingSearch
        canSearch={canSearch}
        isAwaitingResults={isAwaitingResults}
        isSearchBusy={isSearchBusy}
        isSearchError={isSearchError}
        mediaType={mediaType}
        onMediaTypeChange={onMediaTypeChange}
        onQueryChange={onQueryChange}
        onSelect={onSelect}
        query={query}
        rows={rows}
      />
    )
  }

  const { display, phase } = selection

  return (
    <RateSomethingSelection
      canRate={canRate}
      display={display}
      isSaving={isSaving}
      libraryStatus={libraryStatus}
      onChooseAnother={onChooseAnother}
      onRatingChange={onRatingChange}
      onRetry={onRetry}
      onRetryLibrary={onRetryLibrary}
      phase={phase}
      rating={rating}
    />
  )
}

function RateSomethingSearch({
  canSearch,
  isAwaitingResults,
  isSearchBusy,
  isSearchError,
  mediaType,
  onMediaTypeChange,
  onQueryChange,
  onSelect,
  query,
  rows,
}: RateSomethingSearchProps) {
  return (
    <div className="flex flex-col gap-3">
      <TitleSearchQueryField isBusy={isSearchBusy} onQueryChange={onQueryChange} query={query} />
      <TitleSearchMediaTypeToggle mediaType={mediaType} onMediaTypeChange={onMediaTypeChange} />
      <TitleSearchResultList
        canSearch={canSearch}
        isAwaitingResults={isAwaitingResults}
        isSearchError={isSearchError}
        onSelect={onSelect}
        rows={rows}
        selectedKey={null}
        selectionDisabled={false}
      />
    </div>
  )
}

function RateSomethingSelection({
  canRate,
  display,
  isSaving,
  libraryStatus,
  onChooseAnother,
  onRatingChange,
  onRetry,
  onRetryLibrary,
  phase,
  rating,
}: RateSomethingSelectionProps) {
  const { mediaType, posterPath, releaseDate, title } = display
  const detail = rateSomethingSelectionDetail({ mediaType, releaseDate })
  const view = rateSomethingSelectionView({ libraryStatus, phase })

  function handleChooseAnother() {
    onChooseAnother()
  }

  function handleRatingChange(value: null | number) {
    onRatingChange(value)
  }

  function handleRetry() {
    onRetry()
  }

  function handleRetryLibrary() {
    onRetryLibrary()
  }

  const panels: Record<RateSomethingSelectionView, ReactNode> = {
    'catalog-error': (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted-foreground">Could not load this title.</p>
        <Button onClick={handleRetry} type="button" variant="outline">
          Try Again
        </Button>
      </div>
    ),
    'library-error': (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted-foreground">Could not check your library.</p>
        <Button onClick={handleRetryLibrary} type="button" variant="outline">
          Try again
        </Button>
      </div>
    ),
    loading: (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Spinner />
        Loading this title…
      </p>
    ),
    ready: (
      <div className="flex items-center gap-2">
        <InlineRating
          disabled={!canRate}
          label={`Your rating for ${title}`}
          onChange={handleRatingChange}
          size="lg"
          value={rating}
        />
        <span className="tabular-nums">{ratingsScoreLabel(rating)}</span>
        <ShowIf condition={isSaving}>
          <Spinner />
        </ShowIf>
      </div>
    ),
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Item size="xs">
          <ItemMedia>
            <MediaPoster
              alt=""
              className="h-16 w-11 shrink-0 rounded-sm"
              fallbackIconClassName="size-4"
              sizes="44px"
              src={tmdbMediaUrl(posterPath, 'w342')}
            />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{title}</ItemTitle>
            <ShowIf condition={detail.length > 0}>
              <ItemDescription>{detail}</ItemDescription>
            </ShowIf>
          </ItemContent>
        </Item>
      </div>
      {panels[view]}
      <Button disabled={isSaving} onClick={handleChooseAnother} type="button" variant="ghost">
        Choose a Different Title
      </Button>
    </div>
  )
}
