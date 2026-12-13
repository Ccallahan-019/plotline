'use client'

import { FieldGroup, FieldLegend, FieldSet } from '@/components/ui/field'

import { alreadyOnListCount } from '../../services/add-to-watchlists-sheet'
import { AddToWatchlistsSheetRow } from './AddToWatchlistsSheetRow'

type AddToWatchlistsSheetList = {
  id: number
  name: string
}

type AddToWatchlistsSheetSectionProps = {
  checkedIds: ReadonlySet<number>
  counts: ReadonlyMap<number, number>
  lists: readonly AddToWatchlistsSheetList[]
  onCheckedChange: (watchlistId: number, checked: boolean) => void
  rowsDisabled: boolean
  selectedCount: number
  title: string
}

export function AddToWatchlistsSheetSection({
  checkedIds,
  counts,
  lists,
  onCheckedChange,
  rowsDisabled,
  selectedCount,
  title,
}: AddToWatchlistsSheetSectionProps) {
  return (
    <FieldSet>
      <FieldLegend className="mb-2">{title}</FieldLegend>
      <FieldGroup className="gap-3">
        {lists.map((list) => {
          const { id, name } = list

          return (
            <AddToWatchlistsSheetRow
              alreadyOnList={alreadyOnListCount(counts, id)}
              checked={checkedIds.has(id)}
              disabled={rowsDisabled}
              key={id}
              onCheckedChange={onCheckedChange}
              selectedCount={selectedCount}
              watchlistId={id}
              watchlistName={name}
            />
          )
        })}
      </FieldGroup>
    </FieldSet>
  )
}
