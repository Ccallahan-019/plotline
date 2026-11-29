import { LibraryItem } from '@plotline/payload-types'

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
  const durationLabel =
    viewModel.mediaType === 'movie' ? viewModel.runtimeLabel : viewModel.tvDurationLabel

  const itemDescription = buildItemDescription(
    viewModel.releaseYear,
    viewModel.mediaTypeLabel,
    durationLabel,
  )

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Item className="items-start p-0">
          <ItemMedia>
            <MediaGridPoster className="h-auto w-32" media={viewModel.media} ratio={2 / 3} />
          </ItemMedia>

          <ItemContent>
            <ItemTitle>{viewModel.title}</ItemTitle>
            <ItemDescription>{itemDescription}</ItemDescription>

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

function buildItemDescription(
  releaseYear: null | string,
  mediaTypeLabel: null | string,
  durationLabel: null | string,
) {
  return [releaseYear, mediaTypeLabel, durationLabel].filter(Boolean).join(' · ')
}
