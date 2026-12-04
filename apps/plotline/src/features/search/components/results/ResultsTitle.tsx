'use client'

import { formatNumber } from '@plotline/shared/utils'

import { Item, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import { ShowIf } from '@/components/utils/ShowIf'

import { useBrowseMode } from '../../providers/BrowseModeProvider'
import { useMediaType } from '../../providers/MediaTypeProvider'
import { useTmdbBrowse } from '../../providers/TmdbBrowseProvider'

export function ResultsTitle() {
  const { mode } = useBrowseMode()
  const { isInitialLoading, query, searchResults } = useTmdbBrowse()
  const { mediaType } = useMediaType()

  if (isInitialLoading) {
    return (
      <ItemTitle className="flex items-center gap-2 font-heading text-xl font-semibold text-muted-foreground">
        <Spinner aria-hidden="true" />
        Loading titles...
      </ItemTitle>
    )
  }

  const hasQuery = query.trim() !== ''
  const isMovie = mediaType === 'movie'
  const isDiscoverMode = mode === 'discover'
  const resultsCount = searchResults?.total_results ?? 0

  const title = `${formatNumber(resultsCount)} ${isMovie ? 'Movies' : 'TV Series'}`

  const noSearchText = 'No search results'

  const subTitle = hasQuery ? 'matching' : !isDiscoverMode ? noSearchText : null
  const formattedQuery = hasQuery ? `"${query}"` : null

  return (
    <Item className="w-fit p-0" size="xs">
      <ItemContent>
        <ItemTitle className="font-heading text-xl font-semibold">{title}</ItemTitle>

        <ShowIf condition={!!subTitle}>
          <ItemDescription>
            {subTitle}{' '}
            <ShowIf condition={!!formattedQuery}>
              <span className="font-medium italic">{formattedQuery}</span>
            </ShowIf>
          </ItemDescription>
        </ShowIf>
      </ItemContent>
    </Item>
  )
}
