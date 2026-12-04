import { Children, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

type MetadataLineProps = {
  children: ReactNode
  className?: string
}

// Joins metadata pieces with a middle dot and skips null or empty pieces.
export function MetadataLine({ children, className }: MetadataLineProps) {
  const parts = Children.toArray(children).filter((part) => {
    if (typeof part === 'string') {
      return part.length > 0
    }

    return part != null
  })

  if (parts.length === 0) {
    return null
  }

  return (
    <span className={cn('inline-flex max-w-full min-w-0 items-center', className)}>
      {parts.map((part, index) => (
        <span className="inline-flex min-w-0 items-center" key={index}>
          {index > 0 ? <span aria-hidden>{'\u00A0·\u00A0'}</span> : null}
          {part}
        </span>
      ))}
    </span>
  )
}
