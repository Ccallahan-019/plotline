import { TitleBreadcrumbParentProvider } from '@/features/navigation/breadcrumbs/components/TitleBreadcrumbParentProvider'

import { LibraryTitleSearchProvider } from '../../providers/LibraryTitleSearchProvider'
import { LibraryFilterBar } from '../filters/LibraryFilterBar'
import { LibrarySortSelector } from '../filters/LibrarySortSelector'
import { LibraryGrid } from '../grid/LibraryGrid'
import { LibraryPagination } from '../pagination/LibraryPagination'
import { LibraryPageHeading } from './LibraryPageHeading'

export function LibraryPage() {
  return (
    <LibraryTitleSearchProvider>
      <TitleBreadcrumbParentProvider href="/dashboard/library" label="Library">
        <div className="flex flex-col gap-4">
          <LibraryPageHeading />

          <LibraryFilterBar />

          <div className="flex justify-end">
            <LibrarySortSelector />
          </div>

          <section className="flex scroll-mt-6 flex-col gap-5" id="library-results">
            <LibraryGrid />
            <LibraryPagination />
          </section>
        </div>
      </TitleBreadcrumbParentProvider>
    </LibraryTitleSearchProvider>
  )
}
