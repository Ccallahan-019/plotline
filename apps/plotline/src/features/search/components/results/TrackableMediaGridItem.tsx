'use client'

import type { LibraryItem } from '@plotline/payload-types'

import { Fragment } from 'react/jsx-runtime'

import type { MediaDisplay } from '@/features/media-grid/types'

import { AnimatedStatusBadge } from '@/components/utils/AnimatedStatusBadge'
import { AddToLibraryPopover } from '@/features/library/add-to-list/components/AddToLibraryPopover'
import { MediaGridItem } from '@/features/media-grid/grid/components/MediaGridItem'

type TrackableMediaGridItemProps = {
  existingLibraryItem: LibraryItem | undefined
  media: MediaDisplay
}

export function TrackableMediaGridItem({
  existingLibraryItem,
  media,
}: TrackableMediaGridItemProps) {
  function renderPosterOverlay(isRevealed: boolean) {
    return (
      <Fragment>
        <div className="absolute top-1 left-1">
          <AnimatedStatusBadge
            animationKey={existingLibraryItem?.id?.toString() ?? ''}
            className="h-6.5 rounded-md shadow-sm"
            status={existingLibraryItem?.status ?? 'untracked'}
            triggerAnimation={isRevealed}
          />
        </div>
        <div className="absolute right-1 bottom-1">
          <AddToLibraryPopover existingLibraryItem={existingLibraryItem} media={media} />
        </div>
      </Fragment>
    )
  }

  return <MediaGridItem media={media} posterOverlay={renderPosterOverlay} />
}
