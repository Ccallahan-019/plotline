type RangeBadgeBounds = {
  max?: string
  min?: string
}

/**
 * Badge text for one inclusive range.
 *
 * A missing side stays open, matching a filter that does not constrain that end.
 * Equal bounds collapse to that single value.
 *
 * @param bounds.max - Upper bound label, when that side is set
 * @param bounds.min - Lower bound label, when that side is set
 * @returns `7–9`, `7 and above`, `Up to 9`, the single value when both sides match, or `null` when neither is set
 */
export function formatRangeBadgeLabel(bounds: RangeBadgeBounds): null | string {
  const { max, min } = bounds

  if (min !== undefined && min === max) {
    return min
  }

  if (min !== undefined && max === undefined) {
    return `${min} and above`
  }

  if (max !== undefined && min === undefined) {
    return `Up to ${max}`
  }

  if (min !== undefined && max !== undefined) {
    return `${min}–${max}`
  }

  return null
}
