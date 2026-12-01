import type { WatchlistMembership } from '@plotline/payload-types'

import { useMemo } from 'react'

import { useFilterRegistry } from '@/features/media-grid/filters/providers/FilterRegistryProvider'
import { useFilters } from '@/features/media-grid/filters/providers/FiltersProvider'
import { hasActiveFilters } from '@/features/media-grid/filters/services/normalize-filters'
import { getErrorMessage } from '@/utils/get-error-message'

import type { WatchlistMembershipSort } from '../types'

import { filterWatchlistMemberships } from '../services/filter-watchlist-memberships'
import { omitPendingWatchlistRemoves } from '../services/pending-watchlist-remove'
import { sortWatchlistMemberships } from '../services/sort-watchlist-memberships'
import { usePendingWatchlistRemoveKeys } from './use-pending-watchlist-remove-keys'
import { useWatchlistWatchProviders } from './use-watchlist-watch-providers'

export type FilteredWatchlistMemberships =
  | { errorMessage: null | string; status: 'error' }
  | { filtersActive: boolean; memberships: WatchlistMembership[]; status: 'ready' }
  | { status: 'empty' }
  | { status: 'loading' }
  | { status: 'no-matches' }

type UseFilteredWatchlistMembershipsInput = {
  errorMessage: null | string
  isPending: boolean
  memberships: undefined | WatchlistMembership[]
  slug: string
  sort: WatchlistMembershipSort
}

/**
 * Memberships visible on the watchlist detail page after the applied filters.
 *
 * Reads the filter sheet's applied filters. Status, media type, genre, year, rating,
 * and runtime are applied in memory. A streaming filter waits for
 * `useWatchlistWatchProviders`: until that request settles the result is `loading`,
 * and a failure is `error`, so a cold provider cache is not shown as zero matches.
 * In-flight removes stay out of the list. An empty watchlist is `empty`. A list that
 * has titles but no matches is `no-matches`. The ready rows are sorted for display
 * and do not change `sortOrder`.
 *
 * Must run under the watchlist filter providers.
 *
 * @param input.errorMessage - Membership load error shown when the list itself failed
 * @param input.isPending - True while the membership query has no data yet
 * @param input.memberships - Memberships from the detail query, or `undefined` while they are missing
 * @param input.slug - Watchlist slug used by the provider snapshot
 * @param input.sort - Display order for the rows that match
 * @returns The section state: loading, error, empty, no matches, or the sorted rows
 */
export function useFilteredWatchlistMemberships({
  errorMessage,
  isPending,
  memberships,
  slug,
  sort,
}: UseFilteredWatchlistMembershipsInput): FilteredWatchlistMemberships {
  const { appliedFilters } = useFilters()
  const { providerIds } = appliedFilters
  const { context } = useFilterRegistry()
  const { providerRegion } = context
  const providerFilterActive = (providerIds?.length ?? 0) > 0
  const filtersActive = hasActiveFilters(appliedFilters)
  const pendingRemoveKeys = usePendingWatchlistRemoveKeys(slug)
  const listedMemberships = useMemo(
    () =>
      memberships == null ? null : omitPendingWatchlistRemoves(memberships, pendingRemoveKeys),
    [memberships, pendingRemoveKeys],
  )
  const membershipIds = useMemo(
    () => (memberships ?? []).map((membership) => membership.id),
    [memberships],
  )
  const providersQuery = useWatchlistWatchProviders(
    slug,
    membershipIds,
    providerFilterActive && (memberships?.length ?? 0) > 0,
  )
  const providersReady =
    !providerFilterActive ||
    (!providersQuery.isPending && !providersQuery.isError && providersQuery.data != null)
  // The list keeps this array for drag indexes, so it has to stay the same object
  // until the filters, the snapshot, or the memberships actually change.
  const visibleMemberships = useMemo(() => {
    if (listedMemberships == null || listedMemberships.length === 0 || !providersReady) {
      return null
    }

    const filteredMemberships = filterWatchlistMemberships(listedMemberships, appliedFilters, {
      providerKeysByMediaId: providerFilterActive ? providersQuery.data : undefined,
      providerRegion,
    })

    return sortWatchlistMemberships(filteredMemberships, sort)
  }, [
    appliedFilters,
    listedMemberships,
    providerFilterActive,
    providerRegion,
    providersQuery.data,
    providersReady,
    sort,
  ])

  if (listedMemberships == null) {
    if (isPending) {
      return { status: 'loading' }
    }

    if (errorMessage) {
      return { errorMessage, status: 'error' }
    }

    return { status: 'empty' }
  }

  if (listedMemberships.length === 0) {
    return { status: 'empty' }
  }

  if (providerFilterActive) {
    if (providersQuery.isError) {
      return { errorMessage: getErrorMessage(providersQuery.error), status: 'error' }
    }

    if (providersQuery.isPending || providersQuery.data == null) {
      return { status: 'loading' }
    }
  }

  if (visibleMemberships == null || visibleMemberships.length === 0) {
    return { status: 'no-matches' }
  }

  return {
    filtersActive,
    memberships: visibleMemberships,
    status: 'ready',
  }
}
