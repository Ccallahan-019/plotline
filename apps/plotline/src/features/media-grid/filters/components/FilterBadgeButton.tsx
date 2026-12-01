'use client'

import { X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

import type { FilterBadge } from '../types'

import { useFilters } from '../providers/FiltersProvider'
import { formatFilterBadgeLabel } from '../services/format-filter-badge-label'

type FilterBadgeButtonProps = {
  badge: FilterBadge
}

export function FilterBadgeButton({ badge }: FilterBadgeButtonProps) {
  const { removeFilter } = useFilters()
  const { key, prefix, values } = badge
  const { fullLabel, isTruncated, label } = formatFilterBadgeLabel(values)

  function handleClear() {
    removeFilter(key)
  }

  const clearButton = (
    <Button
      aria-label={isTruncated ? `${prefix}: ${fullLabel}` : undefined}
      className="rounded-full text-xs"
      onClick={handleClear}
      variant="secondary"
    >
      <span className="text-muted-foreground">{prefix}:</span> {label}
      <X className="size-3 text-muted-foreground" data-icon="inline-end" />
    </Button>
  )

  if (!isTruncated) {
    return clearButton
  }

  return (
    <Tooltip>
      <TooltipTrigger delay={200} render={clearButton} />
      <TooltipContent className="max-w-xs text-left whitespace-normal">
        {fullLabel}
      </TooltipContent>
    </Tooltip>
  )
}
