'use client'

import type { LibraryItem } from '@plotline/payload-types'

import { Plus } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { ShowIf } from '@/components/utils/ShowIf'
import { AddToLibraryForm } from '@/features/library/add-to-list/components/AddToLibraryForm'

import type { LibraryItemDrawerViewModel } from '../../types'

import { LibraryItemDrawerSection } from './LibraryItemDrawerSection'
import { LibraryItemDrawerWatchlistBadges } from './LibraryItemDrawerWatchlistBadges'
import { LibraryItemDrawerWatchlistsEmpty } from './LibraryItemDrawerWatchlistsEmpty'

type LibraryItemDrawerWatchlistSectionProps = {
  isLoadingWatchlists: boolean
  libraryItem: LibraryItem
  viewModel: LibraryItemDrawerViewModel
}

export function LibraryItemDrawerWatchlistSection({
  isLoadingWatchlists,
  libraryItem,
  viewModel,
}: LibraryItemDrawerWatchlistSectionProps) {
  return (
    <LibraryItemDrawerSection title="On Watchlists">
      <LibraryItemDrawerWatchlistSectionContent
        isLoadingWatchlists={isLoadingWatchlists}
        libraryItem={libraryItem}
        viewModel={viewModel}
      />
    </LibraryItemDrawerSection>
  )
}

function AddToWatchlistBadgeTrigger() {
  return (
    <DialogTrigger
      aria-label="Add to watchlist"
      render={
        <Badge
          className="h-6.5 border-dashed hover:bg-muted"
          render={<button type="button" />}
          variant="outline"
        />
      }
    >
      <Plus data-icon="inline-start" />
      Add
    </DialogTrigger>
  )
}

function AddToWatchlistButtonTrigger() {
  return (
    <DialogTrigger render={<Button type="button" variant="outline" />}>
      <Plus data-icon="inline-start" />
      Add to Watchlist
    </DialogTrigger>
  )
}

function LibraryItemDrawerWatchlistSectionContent({
  isLoadingWatchlists,
  libraryItem,
  viewModel,
}: LibraryItemDrawerWatchlistSectionProps) {
  const [isOpen, setIsOpen] = useState(false)
  const { media, title, watchlists } = viewModel

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen)
  }

  function handleSuccess() {
    setIsOpen(false)
  }

  if (isLoadingWatchlists) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        Loading watchlists…
      </div>
    )
  }

  return (
    <Dialog onOpenChange={handleOpenChange} open={isOpen}>
      {watchlists.length === 0 ? (
        <LibraryItemDrawerWatchlistsEmpty>
          <AddToWatchlistButtonTrigger />
        </LibraryItemDrawerWatchlistsEmpty>
      ) : (
        <LibraryItemDrawerWatchlistBadges watchlists={watchlists}>
          <AddToWatchlistBadgeTrigger />
        </LibraryItemDrawerWatchlistBadges>
      )}

      {/* Above the drawer (z-50) and below portaled combobox options (z-60). */}
      <DialogContent className="z-55" overlayClassName="z-55">
        <DialogHeader className="pr-8">
          <DialogTitle>Add to Watchlists</DialogTitle>
          <DialogDescription className="line-clamp-2">{title}</DialogDescription>
        </DialogHeader>

        <ShowIf condition={isOpen}>
          <AddToLibraryForm
            existingLibraryItem={libraryItem}
            media={media}
            onSuccess={handleSuccess}
          />
        </ShowIf>
      </DialogContent>
    </Dialog>
  )
}
