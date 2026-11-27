'use client'

import { type ComponentProps, type ReactNode } from 'react'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

import { useFieldContext } from '../contexts/form-contexts'

export type ToggleGroupFieldItem<T extends string = string> = {
  className?: string
  disabled?: boolean
  label: string
  value: T
  variant?: 'default' | 'outline'
}

type ToggleGroupBlurEvent = Parameters<NonNullable<ComponentProps<typeof ToggleGroup>['onBlur']>>[0]

type ToggleGroupFieldProps<T extends string> = {
  allowDeselect?: boolean
  itemClassName?: string
  items: ReadonlyArray<ToggleGroupFieldItem<T>>
  onValueChange?: (value: T | undefined) => void
  renderItem?: (item: ToggleGroupFieldItem<T>) => ReactNode
} & Omit<
  ComponentProps<typeof ToggleGroup>,
  'children' | 'defaultValue' | 'onValueChange' | 'value'
>

export function ToggleGroupField<T extends string>({
  allowDeselect = false,
  className,
  itemClassName,
  items,
  onBlur,
  onValueChange,
  renderItem,
  ...props
}: ToggleGroupFieldProps<T>) {
  const field = useFieldContext<T | undefined>()

  function handleBlur(event: ToggleGroupBlurEvent) {
    field.handleBlur()
    onBlur?.(event)
  }

  function handleValueChange(values: string[]) {
    const nextValue = values[0] as T | undefined

    if (nextValue == null && !allowDeselect) {
      return
    }

    field.handleChange(nextValue)
    onValueChange?.(nextValue)
  }

  return (
    <ToggleGroup
      className={cn('w-full', className)}
      onBlur={handleBlur}
      onValueChange={handleValueChange}
      value={field.state.value == null ? [] : [field.state.value]}
      {...props}
    >
      {items.map((item) => (
        <ToggleGroupItem
          aria-label={item.label}
          className={cn(itemClassName, item.className)}
          disabled={item.disabled}
          key={item.value}
          value={item.value}
          variant={item.variant}
        >
          {renderItem?.(item) ?? item.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
