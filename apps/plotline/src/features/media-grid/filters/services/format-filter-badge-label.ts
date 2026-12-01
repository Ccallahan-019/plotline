const FILTER_BADGE_VISIBLE_VALUE_COUNT = 2

type FilterBadgeLabel = {
  fullLabel: string
  isTruncated: boolean
  label: string
}

/**
 * Badge copy for selected filter values.
 *
 * Lists of three or fewer values are shown in full. Longer lists show the first
 * three names and a `+ N` suffix for the rest. `fullLabel` is always the complete
 * comma-separated list, including names hidden on the badge.
 *
 * @param values - Selected value labels, in display order
 * @returns The visible label, the complete label, and whether any names are hidden
 */
export function formatFilterBadgeLabel(values: readonly string[]): FilterBadgeLabel {
  const fullLabel = values.join(', ')

  if (values.length <= FILTER_BADGE_VISIBLE_VALUE_COUNT) {
    return {
      fullLabel,
      isTruncated: false,
      label: fullLabel,
    }
  }

  const hiddenCount = values.length - FILTER_BADGE_VISIBLE_VALUE_COUNT
  const visibleLabel = values.slice(0, FILTER_BADGE_VISIBLE_VALUE_COUNT).join(', ')

  return {
    fullLabel,
    isTruncated: true,
    label: `${visibleLabel} + ${hiddenCount}`,
  }
}
