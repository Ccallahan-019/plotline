'use client'

import type { LibraryItem } from '@plotline/payload-types'

import { AnimatedStatusBadge } from '@/components/utils/AnimatedStatusBadge'
import { LibraryItemDrawer } from '@/features/library/library-grid/components/drawer/LibraryItemDrawer'
import { LogWatchPopover } from '@/features/library/log-watch/components/popover/LogWatchPopover'
import { getMediaFromLibraryItem } from '@/features/library/services/get-media-from-library-item'
import { MediaGridItem } from '@/features/media-grid/grid/components/MediaGridItem'

import { toMediaDisplayFromLibraryItem } from '../../services/to-media-display-from-library-item'

type LibraryGridItemProps = {
  item: LibraryItem
}

export function LibraryGridItem({ item }: LibraryGridItemProps) {
  const mediaDisplay = toMediaDisplayFromLibraryItem(item)
  const media = getMediaFromLibraryItem(item)

  if (!mediaDisplay || !media) {
    return null
  }

  return (
    <MediaGridItem
      media={mediaDisplay}
      posterOverlay={(isHovered) => (
        <div className="absolute inset-1">
          <div className="flex h-full flex-col justify-between gap-2">
            <AnimatedStatusBadge
              animationKey={item.id.toString()}
              className="h-6.5 rounded-md shadow-sm"
              status={item.status}
              triggerAnimation={isHovered}
            />
            <div className="flex justify-end gap-2">
              <LogWatchPopover libraryItem={item} triggerLabel={null} triggerSize="icon" />
              <LibraryItemDrawer item={item} />
            </div>
          </div>
        </div>
      )}
    />
  )
}
