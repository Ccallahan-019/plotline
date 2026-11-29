import type { PropsWithChildren } from 'react'

import { Bookmark } from 'lucide-react'

import { Badge } from '@/components/ui/badge'

import type { LibraryItemDrawerWatchlist } from '../../types'

type LibraryItemDrawerWatchlistBadgesProps = PropsWithChildren<{
  watchlists: LibraryItemDrawerWatchlist[]
}>

export function LibraryItemDrawerWatchlistBadges({
  children,
  watchlists,
}: LibraryItemDrawerWatchlistBadgesProps) {
  return (
    <div className="-ml-0.5 flex flex-wrap gap-2">
      {watchlists.map((watchlist) => (
        <Badge className="h-6.5" key={watchlist.id} variant="outline">
          <Bookmark data-icon="inline-start" fill="currentColor" />
          {watchlist.name}
        </Badge>
      ))}
      {children}
    </div>
  )
}
