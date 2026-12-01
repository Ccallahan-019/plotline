'use client'

import { Watchlist, WatchlistMembership } from '@plotline/payload-types'

import { Spinner } from '@/components/ui/spinner'
import { ErrorEmpty } from '@/components/utils/ErrorEmpty'

import { useFilteredWatchlistMemberships } from '../hooks/use-filtered-watchlist-memberships'
import { MembershipLayout } from '../hooks/use-membership-layout'
import { WatchlistMembershipSort } from '../types'
import { WatchlistMembershipList } from './WatchlistMembershipList'
import { WatchlistMembershipsEmpty } from './WatchlistMembershipsEmpty'
import { WatchlistMembershipsFilteredEmpty } from './WatchlistMembershipsFilteredEmpty'

const ERROR_EMPTY_PROPS = {
  description: 'Ensure the payload app is running and service credentials are configured.',
  title: 'Could not load titles',
}

type WatchlistMembershipSectionProps = {
  challenge: null | Watchlist['challenge']
  errorMessage: null | string
  isPending: boolean
  layout: MembershipLayout | null
  memberships: undefined | WatchlistMembership[]
  onAddTitle: () => void
  showGoalCounts: boolean
  slug: string
  sort: WatchlistMembershipSort
}

export function WatchlistMembershipSection({
  challenge,
  errorMessage,
  isPending,
  layout,
  memberships,
  onAddTitle,
  showGoalCounts,
  slug,
  sort,
}: WatchlistMembershipSectionProps) {
  const view = useFilteredWatchlistMemberships({
    errorMessage,
    isPending,
    memberships,
    slug,
    sort,
  })

  if (view.status === 'loading') {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="size-7" />
      </div>
    )
  }

  if (view.status === 'error') {
    return <ErrorEmpty {...ERROR_EMPTY_PROPS} errorMessage={view.errorMessage} />
  }

  if (view.status === 'empty') {
    return <WatchlistMembershipsEmpty onAddTitle={onAddTitle} />
  }

  if (view.status === 'no-matches') {
    return <WatchlistMembershipsFilteredEmpty />
  }

  return (
    <WatchlistMembershipList
      challenge={challenge}
      filtersActive={view.filtersActive}
      layout={layout}
      memberships={view.memberships}
      onAddTitle={onAddTitle}
      showGoalCounts={showGoalCounts}
      slug={slug}
      sort={sort}
    />
  )
}
