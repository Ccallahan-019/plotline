'use client'

import Link from 'next/link'

import { MediaPoster } from '@/components/media/MediaPoster'
import { MediaTypeIcon } from '@/components/media/MediaTypeIcon'
import { MetadataLine } from '@/components/media/MetadataLine'
import { InlineRating } from '@/components/ratings/InlineRating'
import { TableCell, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

import type { RatingsDeltaTone, RatingsTableRow } from '../../services/ratings-page'

import { formatRatedDate, ratingsDeltaTone } from '../../services/ratings-page'
import { RatingsRowMenu } from './RatingsRowMenu'

type RatingsRowProps = {
  disabled: boolean
  now: Date
  onRatingChange: (reviewId: number, rating: number) => void
  onRemove: (row: RatingsTableRow) => void
  row: RatingsTableRow
  timeZone: null | string
}

export function RatingsRow({
  disabled,
  now,
  onRatingChange,
  onRemove,
  row,
  timeZone,
}: RatingsRowProps) {
  const {
    communityLabel,
    deltaLabel,
    href,
    id,
    mediaType,
    posterUrl,
    ratedAt,
    rating,
    scoreLabel,
    title,
    year,
  } = row
  const ratedLabel = timeZone == null ? null : formatRatedDate(ratedAt, timeZone, now)

  function handleRatingChange(value: null | number) {
    if (value == null) {
      onRemove(row)
      return
    }

    onRatingChange(id, value)
  }

  function handleRemove() {
    onRemove(row)
  }

  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <div className="flex items-center gap-3">
          <Link className="shrink-0" href={href}>
            <MediaPoster
              alt=""
              className="h-14 w-10 shrink-0 rounded-sm"
              fallbackIconClassName="size-3.5"
              sizes="40px"
              src={posterUrl}
            />
          </Link>
          <div className="min-w-0">
            <Link className="font-medium underline-offset-4 hover:underline" href={href}>
              {title}
            </Link>
            <div className="mt-1 text-muted-foreground">
              <MetadataLine>
                <MediaTypeIcon mediaType={mediaType} />
                {year}
              </MetadataLine>
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <InlineRating
            disabled={disabled}
            label={`Your rating for ${title}`}
            onChange={handleRatingChange}
            value={rating}
          />
          <span className="tabular-nums">{scoreLabel}</span>
        </div>
      </TableCell>
      <TableCell>
        <CommunityScore communityLabel={communityLabel} deltaLabel={deltaLabel} />
      </TableCell>
      <TableCell className="text-muted-foreground">{ratedLabel ?? '—'}</TableCell>
      <TableCell className="w-12 text-right">
        <RatingsRowMenu disabled={disabled} href={href} onRemove={handleRemove} title={title} />
      </TableCell>
    </TableRow>
  )
}

const DELTA_TONE_CLASS: Record<RatingsDeltaTone, string> = {
  negative: 'text-destructive',
  neutral: 'text-muted-foreground',
  positive: 'text-emerald-700 dark:text-emerald-400',
}

function CommunityScore({
  communityLabel,
  deltaLabel,
}: {
  communityLabel: null | string
  deltaLabel: null | string
}) {
  if (communityLabel == null) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <div className="flex items-baseline gap-2">
      <span className="tabular-nums">{communityLabel}</span>
      {deltaLabel == null ? null : (
        <span
          className={cn('text-xs tabular-nums', DELTA_TONE_CLASS[ratingsDeltaTone(deltaLabel)])}
        >
          {deltaLabel}
        </span>
      )}
    </div>
  )
}
