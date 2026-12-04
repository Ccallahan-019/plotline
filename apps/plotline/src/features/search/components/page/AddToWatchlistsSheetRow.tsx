'use client'

import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'

import { alreadyOnListHint } from '../../services/add-to-watchlists-sheet'

type AddToWatchlistsSheetRowProps = {
  alreadyOnList: number
  checked: boolean
  disabled: boolean
  onCheckedChange: (watchlistId: number, checked: boolean) => void
  selectedCount: number
  watchlistId: number
  watchlistName: string
}

export function AddToWatchlistsSheetRow({
  alreadyOnList,
  checked,
  disabled,
  onCheckedChange,
  selectedCount,
  watchlistId,
  watchlistName,
}: AddToWatchlistsSheetRowProps) {
  const fieldId = `add-to-watchlists-${watchlistId}`
  const hint = alreadyOnListHint(alreadyOnList, selectedCount)
  const hintId = `${fieldId}-overlap`

  function handleCheckedChange(nextChecked: boolean) {
    onCheckedChange(watchlistId, nextChecked)
  }

  return (
    <Field data-disabled={disabled ? true : undefined} orientation="horizontal">
      <Checkbox
        aria-describedby={hint == null ? undefined : hintId}
        checked={checked}
        disabled={disabled}
        id={fieldId}
        onCheckedChange={handleCheckedChange}
      />
      <FieldContent className="min-w-0">
        <FieldLabel className="w-full whitespace-normal" htmlFor={fieldId}>
          {watchlistName}
        </FieldLabel>
        {hint == null ? null : <FieldDescription id={hintId}>{hint}</FieldDescription>}
      </FieldContent>
    </Field>
  )
}
