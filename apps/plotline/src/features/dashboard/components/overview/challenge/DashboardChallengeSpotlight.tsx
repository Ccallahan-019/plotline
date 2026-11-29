'use client'

import { pickChallengeSpotlight } from '@/features/dashboard/services/challenge-spotlight'
import { useWatchlistCards } from '@/features/watchlists/cards/hooks/use-watchlist-cards'

import { DashboardWidgetError } from '../../state/DashboardWidgetError'
import { DashboardChallengeSpotlightCard } from './DashboardChallengeSpotlightCard'
import { DashboardChallengeSpotlightEmpty } from './DashboardChallengeSpotlightEmpty'
import { DashboardChallengeSpotlightSkeleton } from './DashboardChallengeSpotlightSkeleton'

export function DashboardChallengeSpotlight() {
  const { data, isError, isLoading, refetch } = useWatchlistCards({ filter: 'challenge' })

  function handleRetry() {
    void refetch()
  }

  if (isLoading) {
    return <DashboardChallengeSpotlightSkeleton />
  }

  if (isError) {
    return <DashboardWidgetError message="Couldn't load challenges." onRetry={handleRetry} />
  }

  if (!data || data.length === 0) {
    return <DashboardChallengeSpotlightEmpty reason="none" />
  }

  const card = pickChallengeSpotlight(data)

  if (!card) {
    return <DashboardChallengeSpotlightEmpty reason="inactive" />
  }

  return <DashboardChallengeSpotlightCard card={card} />
}
