import type { WatchlistMembership } from '@plotline/payload-types'
import type { CatalogFilters } from '@plotline/shared/catalog-filters'

import { flatrateProviderKey, matchesCatalogFilters } from '@plotline/shared/catalog-filters'

import type { MediaFilters } from '@/features/media-grid/filters/types'

import { getMembershipLibraryItem, getMembershipMedia } from './membership-media'

export type FilterWatchlistMembershipsOptions = {
  /**
   * Flatrate keys by media id from the watch-providers request.
   * Absent until that request has settled. A present map, including an empty one,
   * is a snapshot: titles missing from it do not match a streaming filter.
   */
  providerKeysByMediaId?: null | ReadonlyMap<number, readonly string[]>
  /** Profile watch region used to build `REGION:id` keys. A blank value falls back to `US`. */
  providerRegion?: null | string
}

/**
 * Memberships that match the applied watchlist filters.
 *
 * Status and media type are applied first. Genre, release year, rating, and runtime
 * then use `matchesCatalogFilters`. Streaming uses the caller's snapshot for the
 * profile region, not the keys already stored on the membership. Until that snapshot
 * is passed, a streaming selection does not exclude titles, so a cold cache is not
 * treated as zero matches. Once it is passed, a title with no matching `REGION:id`
 * key is excluded, including a title the snapshot does not mention.
 *
 * The input array is not modified. Order is preserved; the caller sorts.
 *
 * @param memberships - Rows to filter, usually with library item and media populated
 * @param filters - Applied watchlist filters. Empty groups do not constrain the rows
 * @param options.providerKeysByMediaId - Snapshot of flatrate keys, or absent when it has not settled
 * @param options.providerRegion - Region for the selected provider ids
 * @returns The memberships that satisfy every active filter
 */
export function filterWatchlistMemberships(
  memberships: readonly WatchlistMembership[],
  filters: MediaFilters,
  options?: FilterWatchlistMembershipsOptions,
): WatchlistMembership[] {
  const {
    genreIds,
    mediaTypes,
    providerIds,
    ratingMax,
    ratingMin,
    runtimeMax,
    runtimeMin,
    statuses,
    yearMax,
    yearMin,
  } = filters
  const providerKeysByMediaId = options?.providerKeysByMediaId ?? null
  const providerRegion = options?.providerRegion
  const selectedProviderKeys = selectedFlatrateProviderKeys(
    providerIds,
    providerKeysByMediaId,
    providerRegion,
  )
  const catalogFilters: CatalogFilters = {
    genreIds,
    providerKeys: selectedProviderKeys ?? undefined,
    ratingMax,
    ratingMin,
    runtimeMax,
    runtimeMin,
    yearMax,
    yearMin,
  }

  return memberships.filter((membership) => {
    if (!matchesStatuses(membership, statuses) || !matchesMediaTypes(membership, mediaTypes)) {
      return false
    }

    const media = getMembershipMedia(membership)

    return matchesCatalogFilters(
      {
        flatrateProviderKeys:
          selectedProviderKeys == null
            ? undefined
            : flatrateKeysForMembership(membership, providerKeysByMediaId),
        genres: media?.genres,
        releaseDate: media?.releaseDate,
        runtime: media?.runtime,
        voteAverage: media?.voteAverage,
      },
      catalogFilters,
    )
  })
}

/**
 * Flatrate keys for one membership from the caller's snapshot.
 *
 * A missing media id, or an id the snapshot does not contain, has no keys.
 * Keys stored on the membership are ignored.
 *
 * @param membership - Row being tested
 * @param providerKeysByMediaId - Settled snapshot. Null when the caller has no snapshot
 * @returns Keys for the membership's media, or `null` when the snapshot cannot match it
 */
function flatrateKeysForMembership(
  membership: WatchlistMembership,
  providerKeysByMediaId: null | ReadonlyMap<number, readonly string[]>,
): null | readonly string[] {
  const mediaId = getMembershipMedia(membership)?.id

  if (mediaId == null || providerKeysByMediaId == null) {
    return null
  }

  return providerKeysByMediaId.get(mediaId) ?? null
}

// True when the library-item media type is one of the selected types, or when none are selected.
function matchesMediaTypes(
  membership: WatchlistMembership,
  mediaTypes: MediaFilters['mediaTypes'],
): boolean {
  if (mediaTypes == null || mediaTypes.length === 0) {
    return true
  }

  const mediaType = getMembershipMedia(membership)?.mediaType

  if (mediaType == null) {
    return false
  }

  return mediaTypes.includes(mediaType)
}

// True when the library-item status is one of the selected statuses, or when none are selected.
function matchesStatuses(
  membership: WatchlistMembership,
  statuses: MediaFilters['statuses'],
): boolean {
  if (statuses == null || statuses.length === 0) {
    return true
  }

  const status = getMembershipLibraryItem(membership)?.status

  if (status == null) {
    return false
  }

  return statuses.includes(status)
}

/**
 * `REGION:id` keys for the selected providers, once a snapshot exists.
 *
 * Without a snapshot the streaming filter is not applied. An empty provider
 * selection is not a constraint either.
 *
 * @param providerIds - Selected TMDB watch-provider ids
 * @param providerKeysByMediaId - Settled snapshot, or `null` when it has not arrived
 * @param providerRegion - Profile watch region
 * @returns Keys to require, or `null` when streaming should not constrain the list
 */
function selectedFlatrateProviderKeys(
  providerIds: MediaFilters['providerIds'],
  providerKeysByMediaId: null | ReadonlyMap<number, readonly string[]>,
  providerRegion: null | string | undefined,
): null | string[] {
  if (providerKeysByMediaId == null || providerIds == null || providerIds.length === 0) {
    return null
  }

  return providerIds.map((providerId) => flatrateProviderKey(providerRegion, providerId))
}
