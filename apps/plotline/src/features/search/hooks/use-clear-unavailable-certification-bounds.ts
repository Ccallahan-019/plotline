import { useLayoutEffect } from 'react'

import { CONTENT_RATING_FILTER_KEY } from '@/features/media-grid/filters/definitions/certification-filter'
import { useFilters } from '@/features/media-grid/filters/providers/FiltersProvider'
import {
  type MovieCertification,
  shouldClearCertificationBounds,
} from '@/features/search/services/certification-filter'

/**
 * Drops content-rating bounds the current list cannot display.
 *
 * A failed request, TV, and a region with no ratings all hide the control and its badge.
 * Bounds left behind would keep filtering discover with no remove affordance. The first
 * load keeps existing bounds. A loaded list also drops a code that is not one of its ratings.
 * Removal runs before paint so a bound select does not show Any for a code that is leaving.
 *
 * @param certifications - Ratings shown for the current media type
 * @param isLoading - Whether the movie certification query is still fetching its first list
 */
export function useClearUnavailableCertificationBounds(
  certifications: readonly MovieCertification[],
  isLoading: boolean,
): void {
  const { appliedFilters, draftFilters, removeFilter } = useFilters()
  const shouldClear =
    shouldClearCertificationBounds(appliedFilters, certifications, isLoading) ||
    shouldClearCertificationBounds(draftFilters, certifications, isLoading)

  useLayoutEffect(() => {
    if (!shouldClear) {
      return
    }

    removeFilter(CONTENT_RATING_FILTER_KEY)
  }, [removeFilter, shouldClear])
}
