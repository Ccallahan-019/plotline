import { describe, expect, it } from 'vitest'

import type { MediaDisplay } from '@/features/media-grid/types'

import {
  searchSelectionBarInsetClass,
  type SelectedSearchTitle,
  selectedTitlesLabel,
  setSelectedSearchTitle,
  toggleSelectedSearchTitle,
  toSelectedSearchTitle,
} from '../selected-search-titles'

const fightClub: MediaDisplay = {
  mediaType: 'movie',
  title: 'Fight Club',
  tmdbId: 550,
}

describe('selectedTitlesLabel', () => {
  it('uses the singular for one title', () => {
    expect(selectedTitlesLabel(1)).toBe('1 title selected')
  })

  it('uses the plural for every other count', () => {
    expect(selectedTitlesLabel(0)).toBe('0 titles selected')
    expect(selectedTitlesLabel(2)).toBe('2 titles selected')
  })
})

describe('searchSelectionBarInsetClass', () => {
  it('starts at the viewport edge when the sidebar is an overlay', () => {
    expect(
      searchSelectionBarInsetClass({ isMobile: true, sidebarState: 'expanded' }),
    ).toBe('left-0')
  })

  it('clears the expanded desktop sidebar', () => {
    expect(
      searchSelectionBarInsetClass({ isMobile: false, sidebarState: 'expanded' }),
    ).toBe('left-0 md:left-(--sidebar-width)')
  })

  it('clears the collapsed desktop sidebar', () => {
    expect(
      searchSelectionBarInsetClass({ isMobile: false, sidebarState: 'collapsed' }),
    ).toBe('left-0 md:left-(--sidebar-width-icon)')
  })
})

describe('toSelectedSearchTitle', () => {
  it('keys a title by media type and tmdb id', () => {
    expect(toSelectedSearchTitle(fightClub)).toEqual({
      key: 'movie:550',
      media: fightClub,
    })
  })

  it('keeps the library item id when the title is already in the library', () => {
    expect(toSelectedSearchTitle(fightClub, 12)).toMatchObject({
      key: 'movie:550',
      libraryItemId: 12,
    })
  })

  it('drops a title with no tmdb id', () => {
    expect(toSelectedSearchTitle({ mediaType: 'movie', title: 'Untitled' })).toBeNull()
  })
})

describe('toggleSelectedSearchTitle', () => {
  it('adds a title without mutating the previous set', () => {
    const selected = new Map<string, SelectedSearchTitle>()
    const title = toSelectedSearchTitle(fightClub)

    if (title === null) {
      throw new Error('expected a selectable title')
    }

    const next = toggleSelectedSearchTitle(selected, title)

    expect(selected.size).toBe(0)
    expect([...next.keys()]).toEqual(['movie:550'])
    expect(next.get('movie:550')).toBe(title)
  })

  it('removes a title that is already selected', () => {
    const title = toSelectedSearchTitle(fightClub, 12)

    if (title === null) {
      throw new Error('expected a selectable title')
    }

    const selected = new Map([[title.key, title]])

    expect(toggleSelectedSearchTitle(selected, title).size).toBe(0)
    expect(selected.has('movie:550')).toBe(true)
  })

  it('leaves the set unchanged when the title has no tmdb id', () => {
    const selected = new Map<string, SelectedSearchTitle>()
    const title: SelectedSearchTitle = {
      key: 'movie:1',
      media: { mediaType: 'movie', title: 'Untitled' },
    }

    expect(toggleSelectedSearchTitle(selected, title)).toBe(selected)
  })
})

describe('setSelectedSearchTitle', () => {
  it('adds a missing title when it should be selected', () => {
    const title = toSelectedSearchTitle(fightClub, 4)

    if (title === null) {
      throw new Error('expected a selectable title')
    }

    const next = setSelectedSearchTitle(new Map(), title, true)

    expect(next.get('movie:550')?.libraryItemId).toBe(4)
  })

  it('returns the same map when the title is already in that state', () => {
    const title = toSelectedSearchTitle(fightClub)

    if (title === null) {
      throw new Error('expected a selectable title')
    }

    const selected = new Map([[title.key, title]])

    expect(setSelectedSearchTitle(selected, title, true)).toBe(selected)
    expect(setSelectedSearchTitle(new Map(), title, false).size).toBe(0)
  })

  it('removes a title that should no longer be selected', () => {
    const title = toSelectedSearchTitle(fightClub)

    if (title === null) {
      throw new Error('expected a selectable title')
    }

    const selected = new Map([[title.key, title]])

    expect(setSelectedSearchTitle(selected, title, false).has('movie:550')).toBe(false)
    expect(selected.has('movie:550')).toBe(true)
  })
})
