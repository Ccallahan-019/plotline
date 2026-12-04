import type { FilterRenderContext, MediaFilters } from '../types'

/**
 * Selected watchlist badge values.
 *
 * "Any" is included only when no specific watchlist is selected, because those ids
 * are the filter. "None" stays its own entry, followed by one entry per named watchlist,
 * so the badge can cap the list by value.
 *
 * @param filters - Applied media filters
 * @param context - Name lookup for watchlist ids
 * @returns One label per selected watchlist value, in display order
 */
export function getWatchlistBadgeValues(
  filters: MediaFilters,
  context: FilterRenderContext,
): string[] {
  const { onWatchlist, watchlistIds } = filters
  const labels: string[] = []

  if (onWatchlist === true && !watchlistIds?.length) {
    labels.push('Any')
  }

  if (onWatchlist === false) {
    labels.push('None')
  }

  if (watchlistIds?.length) {
    const labelById = context.watchlistNameById

    for (const watchlistId of watchlistIds) {
      labels.push(labelById?.get(watchlistId) ?? `Watchlist ${watchlistId}`)
    }
  }

  return labels
}
