import { describe, expect, it } from 'vitest'

import { hiddenBreadcrumbSegments } from '../hidden-breadcrumb-segments'

const overview = { href: '/dashboard', kind: 'overview' as const, label: 'Overview' }

describe('hiddenBreadcrumbSegments', () => {
  it('returns nothing for an empty trail', () => {
    expect(hiddenBreadcrumbSegments([])).toEqual([])
  })

  it('returns nothing for a single crumb', () => {
    expect(hiddenBreadcrumbSegments([overview])).toEqual([])
  })

  it('returns nothing when only the ends are present', () => {
    expect(
      hiddenBreadcrumbSegments([
        overview,
        { href: '/dashboard/watchlists', label: 'Watchlists' },
      ]),
    ).toEqual([])
  })

  it('hides the parent between the overview and the current page', () => {
    const parent = { href: '/dashboard/library', label: 'Library' }

    expect(
      hiddenBreadcrumbSegments([overview, parent, { kind: 'pending', label: '' }]),
    ).toEqual([parent])
  })

  it('hides the section and the group in trail order', () => {
    const section = { href: '/dashboard/discover/for-you', label: 'Discover' }
    const group = { label: 'Recommendations' }

    expect(
      hiddenBreadcrumbSegments([overview, section, group, { label: 'Because You Watched…' }]),
    ).toEqual([section, group])
  })
})
