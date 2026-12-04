'use client'

import Link from 'next/link'
import { ReactNode } from 'react'

import { MediaTypeIcon } from '@/components/media/MediaTypeIcon'
import { MetadataLine } from '@/components/media/MetadataLine'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemHeader,
  ItemTitle,
} from '@/components/ui/item'
import { ShowIf } from '@/components/utils/ShowIf'
import { useTitleBreadcrumbLinkProps } from '@/features/navigation/breadcrumbs/components/TitleBreadcrumbParentProvider'
import { cn } from '@/lib/utils'

import type { MediaDisplay } from '../../types'

import { usePosterHeaderReveal } from '../hooks/use-poster-header-reveal'
import { getMediaItemDisplay } from '../services/get-media-item-display'
import { MediaGridPoster } from './MediaGridPoster'
import { MediaPosterReveal } from './MediaPosterReveal'

type MediaGridItemProps = {
  actions?: ReactNode
  className?: string
  href?: string
  media: MediaDisplay | null
  posterOverlay?: (isRevealed: boolean) => ReactNode
  subtitle?: string
}

export function MediaGridItem({
  actions,

  className,
  href,
  media,
  posterOverlay,
  subtitle,
}: MediaGridItemProps) {
  const { cardRef, headerRef, isRevealed } = usePosterHeaderReveal()
  const titleLinkProps = useTitleBreadcrumbLinkProps()

  if (!media) {
    return null
  }

  const { backdropPath, mediaType, overview } = media
  const {
    lengthLabel,
    releaseYear,
    subtitle: customSubtitle,
    titleHref,
  } = getMediaItemDisplay({
    href,
    media,
    subtitle,
  })

  return (
    <Item
      className={cn('content-start items-start overflow-hidden p-0', className)}
      ref={cardRef}
      size="xs"
    >
      <ItemHeader className="relative w-full" ref={headerRef}>
        <MediaGridPoster media={media} ratio={2 / 3} />
        <MediaPosterReveal
          backdropPath={backdropPath}
          isRevealed={isRevealed}
          overview={overview}
        />

        <ShowIf condition={!!posterOverlay}>
          {/* Above the reveal scrim so badges and actions stay visible and clickable. */}
          <div className="absolute inset-0 z-10">{posterOverlay?.(isRevealed)}</div>
        </ShowIf>
      </ItemHeader>

      <ItemContent>
        <Link className="block w-full" href={titleHref} {...titleLinkProps}>
          <ItemTitle>{media.title}</ItemTitle>
        </Link>
        <ItemDescription>
          {customSubtitle != null ? (
            customSubtitle
          ) : (
            <MetadataLine>
              <MediaTypeIcon mediaType={mediaType} />
              {releaseYear}
              {lengthLabel}
            </MetadataLine>
          )}
        </ItemDescription>
        <ShowIf condition={!!actions}>
          <ItemActions className="pb-1">{actions}</ItemActions>
        </ShowIf>
      </ItemContent>
    </Item>
  )
}
