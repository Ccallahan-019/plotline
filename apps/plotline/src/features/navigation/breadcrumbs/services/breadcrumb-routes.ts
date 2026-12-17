import type { SidebarMenuItem } from '@/features/navigation/side-nav/types'

import type { BreadcrumbRoute } from '../types'

import {
  alertsAvailabilityItems,
  dashboardItems,
  discoverItems,
  reviewsAndRatingsItems,
  socialItems,
  statsInsightsItems,
  watchlistsChallengesItems,
} from '../../side-nav/services/sidebar-menu-items'

type NavigationSection = {
  items: SidebarMenuItem[]
  section: string
  sectionHref?: string
}

const navigationSections: NavigationSection[] = [
  { items: dashboardItems, section: 'Dashboard', sectionHref: '/dashboard' },
  {
    items: watchlistsChallengesItems,
    section: 'Watchlists',
    sectionHref: '/dashboard/watchlists',
  },
  {
    items: reviewsAndRatingsItems,
    section: 'Reviews & Ratings',
    sectionHref: '/dashboard/ratings',
  },
  {
    items: statsInsightsItems,
    section: 'Stats & Insights',
    sectionHref: '/dashboard/stats',
  },
  {
    items: discoverItems,
    section: 'Discover',
    sectionHref: '/dashboard/discover/for-you',
  },
  {
    items: alertsAvailabilityItems,
    section: 'Alerts & Availability',
    sectionHref: '/dashboard/alerts/following',
  },
  { items: socialItems, section: 'Social', sectionHref: '/dashboard/social/feed' },
]

// First link in a section, used when that section has no landing page of its own.
function getFirstHref(items: SidebarMenuItem[]): string | undefined {
  for (const item of items) {
    if (item.type === 'standard') {
      const { href } = item

      return href
    }

    const { items: children } = item
    const childHref = children[0]?.href

    if (childHref) {
      return childHref
    }
  }

  return undefined
}

// Stores each sidebar link under its section so breadcrumbs can name the trail.
function registerSectionRoutes(map: Map<string, BreadcrumbRoute>, section: NavigationSection) {
  const { items, section: sectionLabel, sectionHref: landingHref } = section
  const sectionHref = landingHref ?? getFirstHref(items)

  for (const item of items) {
    if (item.type === 'standard') {
      const { href, label } = item

      map.set(href, {
        label,
        section: sectionLabel,
        sectionHref,
      })
      continue
    }

    const { items: children, label: groupLabel } = item

    for (const child of children) {
      const { href, label } = child

      map.set(href, {
        groupLabel,
        label,
        section: sectionLabel,
        sectionHref,
      })
    }
  }
}

export const breadcrumbRouteMap = (() => {
  const map = new Map<string, BreadcrumbRoute>()

  for (const section of navigationSections) {
    registerSectionRoutes(map, section)
  }

  map.set('/dashboard/watchlists/new', {
    label: 'New Watchlist',
    section: 'Watchlists',
    sectionHref: '/dashboard/watchlists',
  })

  return map
})()

export const dynamicBreadcrumbRoutes: {
  formatLabel: (value: string) => string
  parentHref: string
  parentLabel: string
  pattern: RegExp
  /** When set, the last crumb stays a skeleton until the page publishes a label. */
  pendingLabel?: boolean
}[] = [
  {
    formatLabel: () => 'Edit Watchlist',
    parentHref: '/dashboard/watchlists',
    parentLabel: 'Watchlists',
    pattern: /^\/dashboard\/watchlists\/([^/]+)\/edit$/,
  },
  {
    formatLabel: formatSlugLabel,
    parentHref: '/dashboard/watchlists',
    parentLabel: 'My Watchlists',
    pattern: /^\/dashboard\/watchlists\/([^/]+)$/,
  },
  {
    formatLabel: formatSlugLabel,
    parentHref: '/dashboard/challenges',
    parentLabel: 'Challenges',
    pattern: /^\/dashboard\/challenges\/([^/]+)$/,
  },
  {
    formatLabel: (value) => value,
    parentHref: '/dashboard/stats',
    parentLabel: 'Summary',
    pattern: /^\/dashboard\/stats\/year\/(\d+)$/,
  },
  {
    formatLabel: () => '',
    parentHref: '/dashboard/library',
    parentLabel: 'Library',
    pattern: /^\/dashboard\/title\/(?:movie|tv)\/(\d+)$/,
    pendingLabel: true,
  },
]

// Title-cases a URL slug, splitting on hyphens.
export function formatSlugLabel(slug: string) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
