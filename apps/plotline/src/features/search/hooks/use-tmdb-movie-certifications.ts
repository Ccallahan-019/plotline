import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import {
  movieCertificationQueryState,
  placeholderMovieCertifications,
} from '@/features/search/services/certification-filter'
import { fetchTmdbMovieCertifications } from '@/features/search/services/fetch-tmdb'
import { searchQueryKeys } from '@/features/search/services/query-keys'

import { useMediaType } from '../providers/MediaTypeProvider'
import { useTmdbWatchProviders as useTmdbWatchProvidersHook } from './use-tmdb-watch-providers'

// Discover reads the profile region on every request, so a cached list must not linger.
const CERTIFICATION_STALE_TIME_MS = 0

/**
 * Loads movie content ratings for the viewer's watch region.
 *
 * The query runs only while discover is showing films. Its cache key is the region from
 * watch providers, so a profile change that updates providers loads that country's list
 * instead of keeping the previous response. Until providers have a region, the first
 * request still runs under the `current` key and is not reused for a different country.
 * Each visit refetches, because discover sends `certification_country` from the profile.
 *
 * When the certification response names a different region than watch providers, that
 * response is shown immediately and the watch-provider query is invalidated.
 *
 * @param enabled - When `false`, the query does not run
 * @returns The region's certifications, whether discover may send those bounds, the region
 * code, and the query status. `isAwaitingList` stays true until a list is ready and is
 * false after an error. `isError` stays on the result so `SearchFilterRegistryProvider`
 * can keep the viewer's bounds while the list is loading, after a failed request, and
 * for TV. That provider drops them only once a movie list has settled.
 */
export function useTmdbMovieCertifications(enabled: boolean) {
  const queryClient = useQueryClient()
  const { mediaType } = useMediaType()
  const { region: watchRegion } = useTmdbWatchProvidersHook(mediaType)
  const query = useQuery({
    enabled,
    placeholderData: (previousData) => placeholderMovieCertifications(previousData, watchRegion),
    queryFn: fetchTmdbMovieCertifications,
    queryKey: searchQueryKeys.tmdbMovieCertifications(watchRegion),
    staleTime: CERTIFICATION_STALE_TIME_MS,
  })
  const responseRegion = query.data?.region
  const state = movieCertificationQueryState(query.data, watchRegion)

  useEffect(() => {
    if (!enabled || !state.shouldRefreshWatchRegion) {
      return
    }

    void queryClient.invalidateQueries({
      queryKey: searchQueryKeys.tmdbWatchProviders(mediaType),
    })
  }, [enabled, mediaType, queryClient, responseRegion, state.shouldRefreshWatchRegion])

  return {
    ...query,
    certifications: state.certifications,
    isAwaitingList: enabled && !state.isListReady && !query.isError,
    isListReady: !enabled || state.isListReady,
    region: state.region,
  }
}
