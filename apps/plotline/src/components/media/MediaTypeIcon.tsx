'use client'

import type { MediaType } from '@plotline/shared/constants'
import type { LucideIcon } from 'lucide-react'

import { Film, TvMinimal } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { mediaTypeLabel } from '@/features/media-grid/grid/services/media-display-helpers'
import { cn } from '@/lib/utils'

const MEDIA_TYPE_ICONS = {
  movie: Film,
  tv: TvMinimal,
} as const satisfies Record<MediaType, LucideIcon>

type MediaTypeIconProps = {
  className?: string
  mediaType: MediaType
}

/**
 * Film or series mark. The name is the accessible label and the tooltip text.
 *
 * The trigger is a span, not a button, and it is not a tab stop. A button or tab
 * stop inside a link or combobox option would take that control's keyboard behavior.
 */
export function MediaTypeIcon({ className, mediaType }: MediaTypeIconProps) {
  const label = mediaTypeLabel(mediaType)
  const Icon = MEDIA_TYPE_ICONS[mediaType]

  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        delay={200}
        render={<span className="inline-flex shrink-0 items-center" role="img" />}
        tabIndex={-1}
      >
        <Icon aria-hidden className={cn('size-3.5', className)} />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
