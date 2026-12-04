import type { BreadcrumbSegment } from '../types'

/**
 * Crumbs hidden behind the mobile ellipsis.
 *
 * Trails shorter than three crumbs stay fully visible, so the overview and the
 * current page are never folded into the menu.
 *
 * @param segments - Trail in display order
 * @returns The crumbs between the first and the last, or an empty list
 */
export function hiddenBreadcrumbSegments(
  segments: readonly BreadcrumbSegment[],
): BreadcrumbSegment[] {
  if (segments.length < 3) {
    return []
  }

  return segments.slice(1, -1)
}
