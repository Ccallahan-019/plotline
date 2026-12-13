'use client'

import { TmdbSearchResultItem } from '@plotline/shared/tmdb'

import { toMediaDisplayFromTmdbResult } from '@/features/media-grid/grid/services/media-display-helpers'

import { useSearchLibraryItems } from '../../providers/SearchLibraryItemsProvider'
import { useSearchMultiSelect } from '../../providers/SearchMultiSelectProvider'
import { SelectableSearchResultCard } from './SelectableSearchResultCard'
import { TrackableMediaGridItem } from './TrackableMediaGridItem'

type SearchResultMediaGridItemProps = {
  item: TmdbSearchResultItem
}

export function SearchResultMediaGridItem({ item }: SearchResultMediaGridItemProps) {
  const { getLibraryItemForMedia } = useSearchLibraryItems()
  const { enabled } = useSearchMultiSelect()

  const media = toMediaDisplayFromTmdbResult(item)

  if (media === null) {
    return null
  }

  const existingLibraryItem = getLibraryItemForMedia(media)

  if (enabled && media.tmdbId !== undefined) {
    return <SelectableSearchResultCard existingLibraryItem={existingLibraryItem} media={media} />
  }

  return <TrackableMediaGridItem existingLibraryItem={existingLibraryItem} media={media} />
}
