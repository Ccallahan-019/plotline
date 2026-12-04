import { LibraryItem } from '@plotline/payload-types'

import { MediaTypeIcon } from '@/components/media/MediaTypeIcon'
import { MetadataLine } from '@/components/media/MetadataLine'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { StatusBadge } from '@/components/utils/StatusBadge'
import { LogWatchPopover } from '@/features/library/log-watch/components/popover/LogWatchPopover'
import { MediaGridPoster } from '@/features/media-grid/grid/components/MediaGridPoster'

import { LibraryItemDrawerViewModel } from '../../types'
import { LibraryItemPersonalNotes } from './LibraryItemPersonalNotes'
import { UpdateLibraryItemStatusPopover } from './UpdateLibraryItemStatusPopover'

type LibraryItemDrawerPrimaryColumnProps = {
  libraryItem: LibraryItem
  viewModel: LibraryItemDrawerViewModel
}

export function LibraryItemDrawerPrimaryColumn({
  libraryItem,
  viewModel,
}: LibraryItemDrawerPrimaryColumnProps) {
  const { mediaType, releaseYear, runtimeLabel, title, tvDurationLabel } = viewModel
  const durationLabel = mediaType === 'movie' ? runtimeLabel : tvDurationLabel

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Item className="items-start p-0">
          <ItemMedia>
            <MediaGridPoster className="h-auto w-32" media={viewModel.media} ratio={2 / 3} />
          </ItemMedia>

          <ItemContent>
            <ItemTitle>{title}</ItemTitle>
            <ItemDescription>
              <MetadataLine>
                {releaseYear}
                <MediaTypeIcon mediaType={mediaType} />
                {durationLabel}
              </MetadataLine>
            </ItemDescription>

            <StatusBadge className="mt-1.5 -ml-0.5 h-6" status={viewModel.status} />
          </ItemContent>
        </Item>
      </div>

      <div className="flex gap-2">
        <LogWatchPopover libraryItem={libraryItem} />
        <UpdateLibraryItemStatusPopover
          libraryItem={libraryItem}
          status={viewModel.status}
          title={viewModel.title}
        />
      </div>

      <LibraryItemPersonalNotes libraryItem={libraryItem} personalNotes={viewModel.personalNotes} />
    </div>
  )
}
