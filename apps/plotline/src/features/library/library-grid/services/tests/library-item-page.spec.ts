import type { LibraryItem } from '@plotline/payload-types'

import { describe, expect, it } from 'vitest'

import { sliceLibraryItemPage, sortLibraryItems } from '../library-item-page'

describe('sortLibraryItems', () => {
  it('sorts a descending timestamp with nulls first, then createdAt', () => {
    const items = [
      libraryItem({
        createdAt: '2024-01-01T00:00:00.000Z',
        id: 1,
        lastWatchedAt: '2020-01-01T00:00:00.000Z',
      }),
      libraryItem({
        createdAt: '2020-01-01T00:00:00.000Z',
        id: 2,
        lastWatchedAt: null,
      }),
      libraryItem({
        createdAt: '2023-01-01T00:00:00.000Z',
        id: 3,
        lastWatchedAt: '2021-01-01T00:00:00.000Z',
      }),
      libraryItem({
        createdAt: '2024-06-01T00:00:00.000Z',
        id: 4,
        lastWatchedAt: '2021-01-01T00:00:00.000Z',
      }),
    ]

    const sorted = sortLibraryItems(items, 'recently-watched')

    expect(sorted.map((item) => item.id)).toEqual([2, 4, 3, 1])
    expect(items.map((item) => item.id)).toEqual([1, 2, 3, 4])
  })

  it('sorts recently added by createdAt, then id', () => {
    const items = [
      libraryItem({ createdAt: '2020-01-01T00:00:00.000Z', id: 1 }),
      libraryItem({ createdAt: '2021-01-01T00:00:00.000Z', id: 3 }),
      libraryItem({ createdAt: '2021-01-01T00:00:00.000Z', id: 2 }),
    ]

    expect(sortLibraryItems(items, 'recently-added').map((item) => item.id)).toEqual([3, 2, 1])
  })
})

describe('sliceLibraryItemPage', () => {
  it('returns the requested page and counts', () => {
    const items = [libraryItem({ id: 1 }), libraryItem({ id: 2 }), libraryItem({ id: 3 })]

    expect(sliceLibraryItemPage(items, 2, 2)).toEqual({
      docs: [items[2]],
      limit: 2,
      page: 2,
      totalDocs: 3,
      totalPages: 2,
    })
  })

  it('keeps an empty list and a page past the end as an empty page', () => {
    const items = [libraryItem({ id: 1 })]

    expect(sliceLibraryItemPage([], 1, 24)).toMatchObject({
      docs: [],
      page: 1,
      totalDocs: 0,
      totalPages: 1,
    })
    expect(sliceLibraryItemPage(items, 3, 24)).toMatchObject({
      docs: [],
      page: 3,
      totalDocs: 1,
      totalPages: 1,
    })
  })
})

function libraryItem(fields: { createdAt?: string; id: number; lastWatchedAt?: null | string }): LibraryItem {
  return fields as LibraryItem
}
