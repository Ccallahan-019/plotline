'use client'

import { Star } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, type PointerEvent, useState } from 'react'

import { cn } from '@/lib/utils'

import {
  INLINE_RATING_STAR_COUNT,
  starFillWidth,
  type StarHalf,
  starsShownForStoredRating,
  storedRatingAfterHalfStarHit,
  storedRatingAfterKey,
  storedRatingFromStarHalf,
  storedRatingValueText,
} from './inline-rating-value'

type InlineRatingProps = {
  className?: string
  disabled?: boolean
  label?: string
  onChange: (value: null | number) => void
  size?: InlineRatingSize
  value: null | number
}

type InlineRatingSize = 'default' | 'lg'

const STAR_GROUP_CLASS: Record<InlineRatingSize, string> = {
  default: 'gap-0.5',
  lg: 'gap-1',
}

const STAR_ICON_CLASS: Record<InlineRatingSize, string> = {
  default: 'size-4',
  lg: 'size-5',
}

const STAR_INDEXES = Array.from({ length: INLINE_RATING_STAR_COUNT }, (_, starIndex) => starIndex)

type RatingStarProps = {
  displayStars: number
  iconClassName: string
  onPreview: (starIndex: number, half: StarHalf) => void
  onSelect: (starIndex: number, half: StarHalf) => void
  starIndex: number
}

type StarHalfTargetProps = {
  half: StarHalf
  onPreview: (starIndex: number, half: StarHalf) => void
  onSelect: (starIndex: number, half: StarHalf) => void
  starIndex: number
}

/**
 * Controlled half-star rating.
 *
 * `value` is the stored 0.5–10 score, or `null` when empty. The left half of a star sets
 * that half step and the right half sets the whole star. Choosing the current score again
 * clears it. Arrow keys move by half a star, Home and End jump to the ends, and Backspace
 * or Delete clears. The control calls `onChange` and does not load or save a rating.
 */
export function InlineRating({
  className,
  disabled = false,
  label = 'Your rating',
  onChange,
  size = 'default',
  value,
}: InlineRatingProps) {
  // Hovered stored score. Undefined paints `value`, so a click shows the controlled rating.
  const [preview, setPreview] = useState<number | undefined>(undefined)
  const displayStored = preview ?? value
  const displayStars = starsShownForStoredRating(displayStored)
  const announcedStars =
    value == null || !Number.isFinite(value) ? undefined : starsShownForStoredRating(value)
  const iconClassName = STAR_ICON_CLASS[size]

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) {
      return
    }

    const next = storedRatingAfterKey(value, event.key)

    if (next === undefined) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    setPreview(undefined)

    if (next !== value) {
      onChange(next)
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation()

    if (disabled) {
      return
    }

    event.currentTarget.focus({ preventScroll: true })
  }

  function handlePointerLeave() {
    setPreview(undefined)
  }

  function handlePreview(starIndex: number, half: StarHalf) {
    if (disabled) {
      return
    }

    setPreview(storedRatingFromStarHalf(starIndex, half))
  }

  function handleSelect(starIndex: number, half: StarHalf) {
    if (disabled) {
      return
    }

    setPreview(undefined)
    onChange(storedRatingAfterHalfStarHit(value, starIndex, half))
  }

  return (
    <div
      aria-disabled={disabled ? true : undefined}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemax={5}
      aria-valuemin={0.5}
      aria-valuenow={announcedStars}
      aria-valuetext={storedRatingValueText(value)}
      className={cn(
        'inline-flex touch-manipulation items-center rounded-sm outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50',
        STAR_GROUP_CLASS[size],
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
      data-slot="inline-rating"
      onKeyDown={handleKeyDown}
      onPointerCancel={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      role="slider"
      tabIndex={disabled ? -1 : 0}
    >
      {STAR_INDEXES.map((starIndex) => (
        <RatingStar
          displayStars={displayStars}
          iconClassName={iconClassName}
          key={starIndex}
          onPreview={handlePreview}
          onSelect={handleSelect}
          starIndex={starIndex}
        />
      ))}
    </div>
  )
}

function RatingStar({
  displayStars,
  iconClassName,
  onPreview,
  onSelect,
  starIndex,
}: RatingStarProps) {
  return (
    <span className={cn('relative shrink-0', iconClassName)}>
      <Star aria-hidden="true" className={cn(iconClassName, 'text-muted-foreground')} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ width: starFillWidth(starIndex, displayStars) }}
      >
        <Star className={cn(iconClassName, 'fill-current text-foreground')} />
      </span>
      <span className="absolute inset-0 z-10 flex">
        <StarHalfTarget
          half="left"
          onPreview={onPreview}
          onSelect={onSelect}
          starIndex={starIndex}
        />
        <StarHalfTarget
          half="right"
          onPreview={onPreview}
          onSelect={onSelect}
          starIndex={starIndex}
        />
      </span>
    </span>
  )
}

function StarHalfTarget({ half, onPreview, onSelect, starIndex }: StarHalfTargetProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    onSelect(starIndex, half)
  }

  function handleMouseDown(event: MouseEvent<HTMLButtonElement>) {
    // Keep focus on the slider. This button is only a pointer target.
    event.preventDefault()
    event.stopPropagation()
  }

  function handlePointerEnter() {
    onPreview(starIndex, half)
  }

  return (
    <button
      aria-hidden="true"
      className="h-full min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 outline-none"
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onPointerEnter={handlePointerEnter}
      tabIndex={-1}
      type="button"
    />
  )
}
