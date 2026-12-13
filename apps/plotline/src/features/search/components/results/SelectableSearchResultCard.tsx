'use client'

import type { LibraryItem } from '@plotline/payload-types'

import { type MouseEvent, type PointerEvent } from 'react'
import { Fragment } from 'react/jsx-runtime'

import type { MediaDisplay } from '@/features/media-grid/types'

import { Checkbox } from '@/components/ui/checkbox'
import { ItemTitle } from '@/components/ui/item'
import { AnimatedStatusBadge } from '@/components/utils/AnimatedStatusBadge'
import { MediaGridItem } from '@/features/media-grid/grid/components/MediaGridItem'

import { useSearchMultiSelect } from '../../providers/SearchMultiSelectProvider'
import { getLibraryItemLookupKey } from '../../services/build-library-item-lookup'
import { toSelectedSearchTitle } from '../../services/selected-search-titles'

type SelectableSearchResultCardProps = {
  existingLibraryItem: LibraryItem | undefined
  media: MediaDisplay
}

// The card clips overflow and the poster paints over a ring on the header box,
// so the selected ring is an inset overlay above the artwork.
const SELECTED_POSTER_HEADER_CLASS_NAME = [
  'after:pointer-events-none after:absolute after:inset-0 after:z-20 after:rounded-md',
  'after:ring-2 after:ring-inset after:ring-primary after:content-[""]',
].join(' ')

export function SelectableSearchResultCard({
  existingLibraryItem,
  media,
}: SelectableSearchResultCardProps) {
  const { isSelected, setTitleSelected, toggleTitle } = useSearchMultiSelect()
  const { mediaType, title, tmdbId } = media
  const selectedKey = tmdbId === undefined ? null : getLibraryItemLookupKey(mediaType, tmdbId)
  const selected = selectedKey !== null && isSelected(selectedKey)

  function handleCheckboxCheckedChange(checked: boolean) {
    const nextTitle = toSelectedSearchTitle(media, existingLibraryItem?.id)

    if (nextTitle === null) {
      return
    }

    setTitleSelected(nextTitle, checked)
  }

  function handleCheckboxPointerGuard(
    event: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement>,
  ) {
    event.stopPropagation()
  }

  function handleMouseDown(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
  }

  function handleToggle(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.blur()

    const nextTitle = toSelectedSearchTitle(media, existingLibraryItem?.id)

    if (nextTitle === null) {
      return
    }

    toggleTitle(nextTitle)
  }

  function renderPosterOverlay(isRevealed: boolean) {
    return (
      <Fragment>
        {/* Pointer target only. The checkbox and title button are the accessible controls. */}
        <button
          aria-hidden="true"
          className="absolute inset-0 cursor-pointer"
          onClick={handleToggle}
          onMouseDown={handleMouseDown}
          tabIndex={-1}
          type="button"
        />
        <div className="pointer-events-none absolute top-1 left-1">
          <AnimatedStatusBadge
            animationKey={existingLibraryItem?.id?.toString() ?? ''}
            className="h-6.5 rounded-md shadow-sm"
            status={existingLibraryItem?.status ?? 'untracked'}
            triggerAnimation={isRevealed}
          />
        </div>
        <div
          className="absolute right-1 bottom-1 z-10 rounded-md bg-background/95 p-1 shadow-sm backdrop-blur-sm"
          onClick={handleCheckboxPointerGuard}
          onPointerDown={handleCheckboxPointerGuard}
        >
          <Checkbox
            aria-label={`Select ${title}`}
            checked={selected}
            className="bg-background"
            onCheckedChange={handleCheckboxCheckedChange}
          />
        </div>
      </Fragment>
    )
  }

  return (
    <MediaGridItem
      headerClassName={selected ? SELECTED_POSTER_HEADER_CLASS_NAME : undefined}
      media={media}
      posterOverlay={renderPosterOverlay}
      titleAction={
        <button
          aria-pressed={selected}
          className="block w-full cursor-pointer text-left"
          onClick={handleToggle}
          onMouseDown={handleMouseDown}
          type="button"
        >
          <ItemTitle>{title}</ItemTitle>
        </button>
      }
    />
  )
}
