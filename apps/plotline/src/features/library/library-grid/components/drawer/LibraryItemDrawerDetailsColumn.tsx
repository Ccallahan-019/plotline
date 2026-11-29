import type { LibraryItem } from '@plotline/payload-types'

import { formatDate } from '@plotline/shared/utils'

import { formatNumber } from '../../services/drawer-helpers'
import { getLibraryItemSourceLabel } from '../../services/to-library-item-drawer-view-model'
import { LibraryItemDrawerViewModel } from '../../types'
import { LibraryItemDrawerField } from './LibraryItemDrawerField'
import { LibraryItemDrawerSection } from './LibraryItemDrawerSection'
import { LibraryItemDrawerWatchlistSection } from './LibraryItemDrawerWatchlistSection'

type LibraryItemDrawerDetailsColumnProps = {
  isLoadingWatchlists: boolean
  libraryItem: LibraryItem
  viewModel: LibraryItemDrawerViewModel
}

export function LibraryItemDrawerDetailsColumn({
  isLoadingWatchlists,
  libraryItem,
  viewModel,
}: LibraryItemDrawerDetailsColumnProps) {
  return (
    <div className="flex flex-col gap-5">
      <LibraryItemDrawerSection title="Activity">
        <div className="grid gap-2">
          <LibraryItemDrawerField label="Started" value={formatDate(viewModel.startedAt)} />
          <LibraryItemDrawerField
            label="Last Watched"
            value={formatDate(viewModel.lastWatchedAt)}
          />
          <LibraryItemDrawerField label="Completed" value={formatDate(viewModel.completedAt)} />
          <LibraryItemDrawerField
            label="Rewatch Count"
            value={formatNumber(viewModel.rewatchCount)}
          />
          <LibraryItemDrawerField
            label="Source"
            value={getLibraryItemSourceLabel(viewModel.source)}
          />
        </div>
      </LibraryItemDrawerSection>

      <LibraryItemDrawerWatchlistSection
        isLoadingWatchlists={isLoadingWatchlists}
        libraryItem={libraryItem}
        viewModel={viewModel}
      />
    </div>
  )
}
