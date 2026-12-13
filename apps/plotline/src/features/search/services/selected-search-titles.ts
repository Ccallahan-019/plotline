import type { MediaType } from '@plotline/shared/constants'

import type { MediaDisplay } from '@/features/media-grid/types'

import { getLibraryItemLookupKey } from './build-library-item-lookup'

export type SelectedSearchTitle = {
  key: string
  libraryItemId?: number
  media: MediaDisplay
}

type SelectionBarInsetOptions = {
  isMobile: boolean
  sidebarState: 'collapsed' | 'expanded'
}

/**
 * Left offset for the fixed selection bar, past the desktop sidebar.
 *
 * Below the `md` breakpoint the sidebar is an overlay, so the bar stays at the
 * viewport edge even before mobile state has hydrated. A collapsed desktop
 * sidebar uses the icon width.
 *
 * @param options.isMobile - Sidebar is the overlay sheet
 * @param options.sidebarState - Desktop sidebar expanded or collapsed
 * @returns Tailwind classes for the bar's left edge
 */
export function searchSelectionBarInsetClass(options: SelectionBarInsetOptions): string {
  const { isMobile, sidebarState } = options

  if (isMobile) {
    return 'left-0'
  }

  if (sidebarState === 'collapsed') {
    return 'left-0 md:left-(--sidebar-width-icon)'
  }

  return 'left-0 md:left-(--sidebar-width)'
}

// Label for the selection bar: `1 title selected` or `N titles selected`.
export function selectedTitlesLabel(count: number): string {
  return count === 1 ? '1 title selected' : `${count} titles selected`
}

/**
 * Sets whether a title is selected.
 *
 * A request that already matches the set returns the same map. Removing a title
 * that is not selected is a no-op.
 *
 * @param selected - Current selection, keyed by `movie:550`
 * @param title - Title to add or remove
 * @param isSelected - Whether the title should be in the set
 * @returns The next selection
 */
export function setSelectedSearchTitle(
  selected: ReadonlyMap<string, SelectedSearchTitle>,
  title: SelectedSearchTitle,
  isSelected: boolean,
): ReadonlyMap<string, SelectedSearchTitle> {
  const key = titleKey(title)

  if (key === null || selected.has(key) === isSelected) {
    return selected
  }

  const next = new Map(selected)

  if (isSelected) {
    next.set(key, title)
  } else {
    next.delete(key)
  }

  return next
}

/**
 * Adds a title, or removes it when that key is already selected.
 *
 * A title without a TMDB id leaves the set unchanged. The returned map is a new
 * instance when the selection changes.
 *
 * @param selected - Current selection, keyed by `movie:550`
 * @param title - Title to add or remove
 * @returns The next selection
 */
export function toggleSelectedSearchTitle(
  selected: ReadonlyMap<string, SelectedSearchTitle>,
  title: SelectedSearchTitle,
): ReadonlyMap<string, SelectedSearchTitle> {
  const key = titleKey(title)

  if (key === null) {
    return selected
  }

  const next = new Map(selected)

  if (next.has(key)) {
    next.delete(key)
  } else {
    next.set(key, title)
  }

  return next
}

/**
 * Selection entry for a search title, keyed the same way as the library lookup.
 *
 * Titles without a TMDB id cannot be selected. The library item id is included
 * only when the title is already in the profile library.
 *
 * @param media - Display fields needed to add the title later
 * @param libraryItemId - Existing library item id, when the lookup already has this title
 * @returns The selected title, or `null` when `media.tmdbId` is missing
 */
export function toSelectedSearchTitle(
  media: MediaDisplay,
  libraryItemId?: number,
): null | SelectedSearchTitle {
  const { mediaType, tmdbId } = media
  const key = selectionKey(mediaType, tmdbId)

  if (key === null) {
    return null
  }

  return {
    key,
    ...(libraryItemId === undefined ? {} : { libraryItemId }),
    media,
  }
}

// `movie:550` key, or null when the title has no TMDB id.
function selectionKey(mediaType: MediaType, tmdbId: number | undefined): null | string {
  if (tmdbId === undefined) {
    return null
  }

  return getLibraryItemLookupKey(mediaType, tmdbId)
}

// Lookup key for a stored title. Recomputed from its media so the map key stays aligned.
function titleKey(title: SelectedSearchTitle): null | string {
  const { mediaType, tmdbId } = title.media

  return selectionKey(mediaType, tmdbId)
}
