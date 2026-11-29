import { describe, expect, it } from 'vitest'

import { certificationFilterError } from '@/features/search/services/certification-filter'

import type { FilterDefinition, FilterValidationErrors, MediaFilters } from '../../types'

import { validateFilters } from '../validate-filters'

const contentRatingDefinition: FilterDefinition = {
  key: 'content-rating',
  label: 'Content rating',
  remove: (filters) => filters,
  render: () => null,
  validate: (filters: MediaFilters): FilterValidationErrors => {
    const { certificationMax, certificationMin } = filters
    const message = certificationFilterError({ certificationMax, certificationMin }, [])
    const errors: FilterValidationErrors = {}

    if (message) {
      errors['content-rating'] = message
    }

    return errors
  },
}

const genreDefinition: FilterDefinition = {
  key: 'genre',
  label: 'Genre',
  remove: (filters) => filters,
  render: () => null,
}

describe('validateFilters', () => {
  it('does not block on a content-rating error when that filter is hidden', () => {
    const filters = { certificationMin: 'PG', genreIds: [18] }

    expect(validateFilters(filters, [contentRatingDefinition, genreDefinition])).toEqual({
      'content-rating': 'Content ratings are not available for your region.',
    })
    expect(validateFilters(filters, [genreDefinition])).toEqual({})
  })
})
