import { describe, expect, it } from 'vitest'

import { getBreadcrumbs } from '../get-breadcrumbs'

describe('ratings breadcrumbs', () => {
  it('labels My Ratings under Overview', () => {
    expect(getBreadcrumbs('/dashboard/ratings')).toEqual([
      { href: '/dashboard', kind: 'overview', label: 'Overview' },
      { label: 'My Ratings' },
    ])
  })

  it('drops the old review links', () => {
    const labels = [
      ...getBreadcrumbs('/dashboard/reviews'),
      ...getBreadcrumbs('/dashboard/reviews/rated'),
      ...getBreadcrumbs('/dashboard/reviews/written'),
    ].map((crumb) => crumb.label)

    expect(labels).not.toContain('All Reviews')
    expect(labels).not.toContain('Rating Only')
    expect(labels).not.toContain('Written Reviews')
  })
})
