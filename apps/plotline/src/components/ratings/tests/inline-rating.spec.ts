import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { InlineRating } from '../InlineRating'

type RenderRatingProps = {
  disabled?: boolean
  label?: string
  size?: 'default' | 'lg'
}

function fillWidths(html: string): string[] {
  return [...html.matchAll(/width:\s*([^;"]+)/g)].map((match) => match[1]?.trim() ?? '')
}

function renderRating(value: null | number, props?: RenderRatingProps): string {
  return renderToStaticMarkup(
    createElement(InlineRating, {
      onChange: () => {
        throw new Error('InlineRating called onChange during render')
      },
      value,
      ...props,
    }),
  )
}

describe('InlineRating', () => {
  it('renders an empty rating the pointer can set', () => {
    const html = renderRating(null)

    expect(html).toContain('data-slot="inline-rating"')
    expect(html).toContain('role="slider"')
    expect(html).toContain('aria-label="Your rating"')
    expect(html).toContain('aria-valuetext="Not rated"')
    expect(html).toContain('aria-valuemin="0.5"')
    expect(html).toContain('aria-valuemax="5"')
    expect(html).not.toContain('aria-valuenow')
    expect(html).toContain('tabindex="0"')
    expect(html.match(/type="button"/g)).toHaveLength(10)
    expect(fillWidths(html)).toEqual(['0%', '0%', '0%', '0%', '0%'])
  })

  it('renders a stored half-star score out of 5', () => {
    const html = renderRating(9)

    expect(html).toContain('aria-valuenow="4.5"')
    expect(html).toContain('aria-valuetext="4.5 out of 5 stars"')
    expect(fillWidths(html)).toEqual(['100%', '100%', '100%', '100%', '50%'])
  })

  it('uses the caller label and can render the larger stars', () => {
    const html = renderRating(10, { label: 'Rating for Dune', size: 'lg' })

    expect(html).toContain('aria-label="Rating for Dune"')
    expect(html).toContain('aria-valuetext="5.0 out of 5 stars"')
    expect(html).toContain('size-5')
    expect(html).not.toContain('size-4')
  })

  it('renders a disabled control that is not in the tab order', () => {
    const html = renderRating(2, { disabled: true })

    expect(html).toContain('aria-disabled="true"')
    expect(html).toContain('tabindex="-1"')
    expect(html).toContain('aria-valuetext="1.0 out of 5 stars"')
  })
})
