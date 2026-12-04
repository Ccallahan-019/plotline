import type { FilterDefinition, FilterFieldRenderProps, FilterValidationErrors } from '../types'

import { SliderRangeFilterField } from '../components/SliderRangeFilterField'
import {
  formatRuntimeLabel,
  getDefaultRuntimeRange,
  RUNTIME_RANGE_MAX,
  RUNTIME_RANGE_MIN,
} from '../constants'
import { formatRangeBadgeLabel } from '../services/format-range-badge-label'

export const RUNTIME_FILTER_KEY = 'runtime'

function RuntimeFilterField({ draftFilters, errors, setDraftFilters }: FilterFieldRenderProps) {
  const { max: defaultRuntimeMax, min: defaultRuntimeMin } = getDefaultRuntimeRange()

  const runtimeRange: [number, number] = [
    draftFilters.runtimeMin ?? defaultRuntimeMin,
    draftFilters.runtimeMax ?? defaultRuntimeMax,
  ]

  const handleChange = (runtimeMin: number, runtimeMax: number) => {
    setDraftFilters({
      ...draftFilters,
      runtimeMax,
      runtimeMin,
    })
  }

  return (
    <SliderRangeFilterField
      error={errors[RUNTIME_FILTER_KEY]}
      formatValue={formatRuntimeLabel}
      label="Runtime"
      max={RUNTIME_RANGE_MAX}
      min={RUNTIME_RANGE_MIN}
      onChange={handleChange}
      range={runtimeRange}
      step={5}
    />
  )
}

export const runtimeFilterDefinition: FilterDefinition = {
  group: 'tmdb',
  key: RUNTIME_FILTER_KEY,
  label: 'Runtime',
  remove: (filters) => {
    const next = { ...filters }
    delete next.runtimeMin
    delete next.runtimeMax
    return next
  },
  render: (props) => <RuntimeFilterField {...props} />,
  toBadge: (filters) => {
    const { runtimeMax, runtimeMin } = filters
    const label = formatRangeBadgeLabel({
      max: runtimeMax === undefined ? undefined : formatRuntimeLabel(runtimeMax),
      min: runtimeMin === undefined ? undefined : formatRuntimeLabel(runtimeMin),
    })

    if (label == null) {
      return null
    }

    return {
      key: RUNTIME_FILTER_KEY,
      prefix: 'Runtime',
      values: [label],
    }
  },
  validate: (filters): FilterValidationErrors => {
    const runtimeMin = filters.runtimeMin
    const runtimeMax = filters.runtimeMax
    const errors: FilterValidationErrors = {}

    if (runtimeMin !== undefined && runtimeMax !== undefined && runtimeMin > runtimeMax) {
      errors[RUNTIME_FILTER_KEY] = 'Minimum runtime must be less than or equal to maximum.'
    }

    return errors
  },
}
