'use client'

import { Search, X } from 'lucide-react'

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ShowIf } from '@/components/utils/ShowIf'

import {
  isRatingsSort,
  isRatingsTypeFilter,
  RATINGS_SORT_OPTIONS,
  RATINGS_TYPE_FILTERS,
  type RatingsSort,
  ratingsSortLabel,
  type RatingsTypeFilter,
  ratingsTypeLabel,
} from '../../services/ratings-page'

type RatingsFiltersProps = {
  mediaType: RatingsTypeFilter
  onMediaTypeChange: (mediaType: RatingsTypeFilter) => void
  onQueryChange: (query: string) => void
  onSortChange: (sort: RatingsSort) => void
  query: string
  sort: RatingsSort
}

export function RatingsFilters({
  mediaType,
  onMediaTypeChange,
  onQueryChange,
  onSortChange,
  query,
  sort,
}: RatingsFiltersProps) {
  function handleMediaTypeChange(values: string[]) {
    const next = values[0]

    if (next == null || !isRatingsTypeFilter(next)) {
      return
    }

    onMediaTypeChange(next)
  }

  function handleQueryChange(event: React.ChangeEvent<HTMLInputElement>) {
    onQueryChange(event.target.value)
  }

  function handleSortChange(value: null | RatingsSort) {
    if (value == null || !isRatingsSort(value)) {
      return
    }

    onSortChange(value)
  }

  function handleClearQuery() {
    onQueryChange('')
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <InputGroup className="w-full sm:max-w-xs">
        <InputGroupInput
          aria-label="Find a title"
          onChange={handleQueryChange}
          placeholder="Find a title"
          value={query}
        />
        <InputGroupAddon align="inline-start">
          <Search />
        </InputGroupAddon>

        <ShowIf condition={query.length > 0}>
          <InputGroupAddon align="inline-end">
            <InputGroupButton onClick={handleClearQuery}>
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        </ShowIf>
      </InputGroup>

      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          aria-label="Film or TV"
          onValueChange={handleMediaTypeChange}
          size="sm"
          value={[mediaType]}
          variant="outline"
        >
          {RATINGS_TYPE_FILTERS.map((filter) => (
            <ToggleGroupItem key={filter} value={filter}>
              {ratingsTypeLabel(filter)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Select onValueChange={handleSortChange} value={sort}>
          <SelectTrigger aria-label="Sort ratings" className="min-w-44">
            Sort: {ratingsSortLabel(sort)}
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false} className="p-1">
            {RATINGS_SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
