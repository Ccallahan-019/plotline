import type { StreamingPlatform, StreamingPlatformMeta } from '@plotline/shared/constants'

import { STREAMING_PLATFORM_REGISTRY } from '@plotline/shared/constants'
import { useState } from 'react'

import { StreamingPlatformIcon } from '@/components/platform/StreamingPlatformIcon'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ToggleGroupField,
  type ToggleGroupFieldItem,
} from '@/features/forms/components/ToggleGroupField'
import { cn } from '@/lib/utils'

import { useStreamingPlatformLogos } from '../../../hooks/use-streaming-platform-logos'
import {
  type PlatformLogoPhase,
  showsPlatformGlyph,
} from '../../../services/shows-platform-glyph'
import { LogWatchPlatformPopoverField } from './LogWatchPlatformPopoverField'

const PLATFORM_TOGGLE_GAP_CLASS_NAME =
  'flex w-full justify-center flex-wrap sm:gap-x-6 sm:gap-y-4 gap-x-4 gap-y-3'

// The pressed ring sits on the artwork. Focus uses a separate inset ring on the
// whole control, including the label, so keyboard focus does not look selected.
const PLATFORM_TOGGLE_CLASS_NAME = [
  'group/platform flex h-auto w-20 min-w-20 flex-col items-center gap-1.5 p-0 whitespace-normal',
  'hover:bg-transparent aria-pressed:bg-transparent',
  'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70',
].join(' ')

const ARTWORK_RING_CLASS_NAME = [
  'after:pointer-events-none after:absolute after:inset-0 after:z-10 after:rounded-[inherit] after:opacity-0 after:ring-2 after:ring-inset after:ring-primary after:transition-opacity after:content-[""]',
  'group-hover/platform:group-not-data-pressed/platform:after:opacity-50',
  'group-data-pressed/platform:after:opacity-100',
].join(' ')

const LOGO_ARTWORK_CLASS_NAME = cn(
  'relative flex size-16 items-center justify-center overflow-hidden rounded-lg',
  ARTWORK_RING_CLASS_NAME,
)

const ICON_ARTWORK_CLASS_NAME = cn(
  'relative flex size-16 items-center justify-center overflow-hidden rounded-lg border border-input',
  ARTWORK_RING_CLASS_NAME,
)

const PLATFORM_TOGGLE_ITEMS = STREAMING_PLATFORM_REGISTRY.map(toPlatformToggleItem)

type LogoArtworkState = {
  path: null | string
  phase: PlatformLogoPhase
}

type LogWatchPlatformFieldContentProps = {
  disabled?: boolean
  layout?: 'compact' | 'expanded'
}

export function LogWatchPlatformFieldContent({
  disabled = false,
  layout = 'compact',
}: LogWatchPlatformFieldContentProps) {
  const { getPlatformLogoPath, isPending } = useStreamingPlatformLogos()

  const isCompact = layout === 'compact'

  function renderPlatformToggle(item: ToggleGroupFieldItem<StreamingPlatform>) {
    const { label, value } = item

    return (
      <>
        <PlatformToggleArtwork
          isPending={isPending}
          logoPath={getPlatformLogoPath(value)}
          platform={value}
        />
        <span className="w-full text-center text-xs leading-tight text-nowrap">{label}</span>
      </>
    )
  }

  if (isCompact) {
    return <LogWatchPlatformPopoverField disabled={disabled} placeholder="Select a platform..." />
  }

  return (
    <ToggleGroupField
      allowDeselect
      className={PLATFORM_TOGGLE_GAP_CLASS_NAME}
      disabled={disabled}
      items={PLATFORM_TOGGLE_ITEMS}
      renderItem={renderPlatformToggle}
    />
  )
}

// One placeholder covers the wait for provider paths and image decode. The icon
// reports load and error so a failed logo takes the bordered glyph frame.
function PlatformToggleArtwork({
  isPending,
  logoPath,
  platform,
}: {
  isPending: boolean
  logoPath: null | string
  platform: StreamingPlatform
}) {
  const [logoState, setLogoState] = useState<LogoArtworkState>({
    path: logoPath,
    phase: 'loading',
  })
  const phase = logoState.path === logoPath ? logoState.phase : 'loading'
  const showGlyph = showsPlatformGlyph(platform, isPending, logoPath, phase)

  function handleLogoError() {
    setLogoState((current) =>
      current.path === logoPath && current.phase === 'error'
        ? current
        : { path: logoPath, phase: 'error' },
    )
  }

  function handleLogoLoad() {
    setLogoState((current) =>
      current.path === logoPath && current.phase === 'ready'
        ? current
        : { path: logoPath, phase: 'ready' },
    )
  }

  return (
    <span className={showGlyph ? ICON_ARTWORK_CLASS_NAME : LOGO_ARTWORK_CLASS_NAME}>
      {phase === 'loading' && !showGlyph ? (
        <Skeleton className="absolute inset-0 size-full rounded-[inherit]" />
      ) : null}
      {showGlyph ? (
        <StreamingPlatformIcon platform={platform} />
      ) : logoPath ? (
        <StreamingPlatformIcon
          className={phase === 'ready' ? undefined : 'opacity-0'}
          logoPath={logoPath}
          onError={handleLogoError}
          onLoad={handleLogoLoad}
          platform={platform}
        />
      ) : null}
    </span>
  )
}

function toPlatformToggleItem(
  entry: StreamingPlatformMeta,
): ToggleGroupFieldItem<StreamingPlatform> {
  const { label, value } = entry

  return {
    className: PLATFORM_TOGGLE_CLASS_NAME,
    label,
    value,
    variant: 'default',
  }
}
