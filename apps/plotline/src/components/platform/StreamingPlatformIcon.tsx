'use client'

import type { StreamingPlatform, StreamingPlatformLucideIcon } from '@plotline/shared/constants'
import type { LucideIcon } from 'lucide-react'
import type { RefObject } from 'react'

import { getStreamingPlatformMeta } from '@plotline/shared/constants'
import { Clapperboard, Disc, MoreHorizontal } from 'lucide-react'
import Image from 'next/image'
import { useLayoutEffect, useRef } from 'react'

import { tmdbLogoUrl } from '@/lib/tmdb/tmdb-image-url'
import { cn } from '@/lib/utils'

import { platformFallbackMark } from './platform-fallback-mark'

const LUCIDE_ICONS = {
  clapperboard: Clapperboard,
  disc: Disc,
  'more-horizontal': MoreHorizontal,
} as const satisfies Record<StreamingPlatformLucideIcon, LucideIcon>

export type StreamingPlatformIconProps = {
  className?: string
  logoPath?: null | string
  onError?: () => void
  onLoad?: () => void
  platform: StreamingPlatform
}

export function StreamingPlatformIcon({
  className,
  logoPath,
  onError,
  onLoad,
  platform,
}: StreamingPlatformIconProps) {
  if (logoPath) {
    return (
      <PlatformLogoImage
        className={className}
        key={logoPath}
        logoPath={logoPath}
        onError={onError}
        onLoad={onLoad}
      />
    )
  }

  return <PlatformGlyph platform={platform} />
}

function PlatformGlyph({ platform }: { platform: StreamingPlatform }) {
  const { lucideIcon } = getStreamingPlatformMeta(platform)

  if (lucideIcon) {
    const Icon = LUCIDE_ICONS[lucideIcon]

    return <Icon aria-hidden className="size-8" strokeWidth={1.5} />
  }

  return (
    <span
      aria-hidden
      className="absolute inset-0 flex items-center justify-center bg-muted text-sm font-medium"
    >
      {platformFallbackMark(platform)}
    </span>
  )
}

/**
 * Logo image that reports ready and broken artwork to the parent.
 *
 * The parent owns the one loading placeholder. Eager loading lets a cached file
 * be decoded before paint, so that placeholder does not flash on a repeat visit.
 */
function PlatformLogoImage({
  className,
  logoPath,
  onError,
  onLoad,
}: {
  className?: string
  logoPath: string
  onError?: () => void
  onLoad?: () => void
}) {
  const imageRef = useRef<HTMLImageElement>(null)

  useSettleCachedLogo(imageRef, logoPath, onLoad)

  function handleError() {
    onError?.()
  }

  function handleLoad() {
    onLoad?.()
  }

  return (
    <Image
      alt=""
      aria-hidden
      className={cn('rounded-lg object-contain p-1', className)}
      fill
      loading="eager"
      onError={handleError}
      onLoad={handleLoad}
      ref={imageRef}
      sizes="64px"
      src={tmdbLogoUrl(logoPath)}
    />
  )
}

/**
 * Marks a logo loaded before paint when the browser already decoded it.
 *
 * `next/image` calls `onLoad` only after `img.decode()`, which resolves past the
 * first paint. A cached tile would flash its placeholder unless this check
 * settles the phase in `useLayoutEffect`.
 *
 * @param imageRef - The logo `img` rendered by `next/image`
 * @param logoPath - Current logo path; the check runs again when it changes
 * @param onLoad - Called when the image already has pixels. Omitted when the caller does not track load state
 */
function useSettleCachedLogo(
  imageRef: RefObject<HTMLImageElement | null>,
  logoPath: string,
  onLoad: (() => void) | undefined,
): void {
  // `onLoad` is a dependency, so a new callback re-runs the check. That is harmless: the
  // check only reads the image, and the parent's load handler ignores a repeat for a path
  // it already marked ready. The installed react-hooks lint plugin does not know Effect
  // Events, so this avoids both a ref write during render and a lint suppression.
  useLayoutEffect(() => {
    const image = imageRef.current

    if (image?.complete && image.naturalWidth > 0) {
      onLoad?.()
    }
  }, [imageRef, logoPath, onLoad])
}
