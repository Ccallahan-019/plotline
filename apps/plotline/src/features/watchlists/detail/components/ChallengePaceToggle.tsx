'use client'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import type { ChallengePaceChoice } from '../services/challenge-detail-view'

type ChallengePaceToggleProps<Value extends string> = {
  label: string
  onChange: (value: Value) => void
  options: readonly ChallengePaceChoice<Value>[]
  value: Value
}

export function ChallengePaceToggle<Value extends string>({
  label,
  onChange,
  options,
  value,
}: ChallengePaceToggleProps<Value>) {
  function handleChange(next: string[]) {
    const selected = options.find((option) => option.value === next[0])

    if (!selected) {
      return
    }

    onChange(selected.value)
  }

  return (
    <ToggleGroup
      aria-label={label}
      onValueChange={handleChange}
      size="sm"
      spacing={0}
      value={[value]}
      variant="outline"
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
