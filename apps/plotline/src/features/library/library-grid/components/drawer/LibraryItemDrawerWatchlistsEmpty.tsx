import type { PropsWithChildren } from 'react'

import { BookmarkOff } from 'lucide-react'

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export function LibraryItemDrawerWatchlistsEmpty({ children }: PropsWithChildren) {
  return (
    <Empty className="border p-4">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BookmarkOff />
        </EmptyMedia>
        <EmptyTitle>Not on Any Watchlists</EmptyTitle>
        <EmptyDescription>This title has not been added to a watchlist.</EmptyDescription>
      </EmptyHeader>

      <EmptyContent>{children}</EmptyContent>
    </Empty>
  )
}
