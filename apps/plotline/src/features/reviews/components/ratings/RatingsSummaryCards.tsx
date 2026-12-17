'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DashboardWidgetError } from '@/features/dashboard/components/state/DashboardWidgetError'
import { DashboardWidgetSkeleton } from '@/features/dashboard/components/state/DashboardWidgetSkeleton'

import type { RatingSummary } from '../../services/rating-summary'

import { type RatingsSummaryCard, ratingsSummaryCards } from '../../services/ratings-page'

type RatingsSummaryCardsProps = {
  isError: boolean
  isLoading: boolean
  onRetry: () => void
  summary: null | RatingSummary
}

const SUMMARY_SKELETONS = [0, 1, 2, 3]

export function RatingsSummaryCards({
  isError,
  isLoading,
  onRetry,
  summary,
}: RatingsSummaryCardsProps) {
  function handleRetry() {
    onRetry()
  }

  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SUMMARY_SKELETONS.map((card) => (
          <DashboardWidgetSkeleton className="h-28" key={card} />
        ))}
      </div>
    )
  }

  if (isError || summary == null) {
    return (
      <DashboardWidgetError message="Couldn't load your rating summary." onRetry={handleRetry} />
    )
  }

  const cards = ratingsSummaryCards(summary)

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const { label } = card

        return <SummaryCard card={card} key={label} />
      })}
    </div>
  )
}

function SummaryCard({ card }: { card: RatingsSummaryCard }) {
  const { description, label, value } = card

  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      {description == null ? null : (
        <CardContent className="text-muted-foreground">{description}</CardContent>
      )}
    </Card>
  )
}
