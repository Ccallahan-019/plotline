import { useLayoutEffect } from 'react'

import { CONTENT_RATING_FILTER_KEY } from '@/features/media-grid/filters/definitions/certification-filter'
import { useFilters } from '@/features/media-grid/filters/providers/FiltersProvider'
import {
  type MovieCertification,
  shouldClearCertificationBounds,
} from '@/features/search/services/certification-filter'

/**
 * Drops content-rating bounds that a settled movie list cannot display.
 *
 * A region with no ratings, or a loaded list that lacks a selected code, removes the
 * filter. A list that is still loading, a failed request, and TV keep the bounds in state:
 * the control and its badge hide and discover omits the bounds meanwhile, but a network
 * blip or a switch to TV must not discard what the viewer chose.
 * Removal runs before paint so a bound select does not show Any for a code that is leaving.
 *
 * @param certifications - Ratings shown for the current media type
 * @param holdBounds - `true` while the list is loading, after a failed request, or when the
 * media type is not movies, so existing bounds stay
 */
export function useClearUnavailableCertificationBounds(
  certifications: readonly MovieCertification[],
  holdBounds: boolean,
): void {
  const { appliedFilters, draftFilters, removeFilter } = useFilters()
  const shouldClear =
    shouldClearCertificationBounds(appliedFilters, certifications, holdBounds) ||
    shouldClearCertificationBounds(draftFilters, certifications, holdBounds)

  useLayoutEffect(() => {
    if (!shouldClear) {
      return
    }

    removeFilter(CONTENT_RATING_FILTER_KEY)
  }, [removeFilter, shouldClear])
}
