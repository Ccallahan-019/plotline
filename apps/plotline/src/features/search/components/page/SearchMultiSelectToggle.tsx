'use client'

import { Toggle } from '@/components/ui/toggle'

import { useSearchMultiSelect } from '../../providers/SearchMultiSelectProvider'

export function SearchMultiSelectToggle() {
  const { enabled, setEnabled } = useSearchMultiSelect()

  function handlePressedChange(pressed: boolean) {
    setEnabled(pressed)
  }

  return (
    <Toggle onPressedChange={handlePressedChange} pressed={enabled} variant="outline">
      Multi Select
    </Toggle>
  )
}
