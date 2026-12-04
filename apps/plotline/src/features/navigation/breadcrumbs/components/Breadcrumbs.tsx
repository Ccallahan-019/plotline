'use client'

import { usePathname } from 'next/navigation'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { cn } from '@/lib/utils'

import { applyBreadcrumbOverride } from '../services/apply-breadcrumb-override'
import { getBreadcrumbs } from '../services/get-breadcrumbs'
import { hiddenBreadcrumbSegments } from '../services/hidden-breadcrumb-segments'
import { BreadcrumbSegment } from '../types'
import { BreadcrumbItemContent } from './BreadcrumbItemContent'
import { useBreadcrumbOverride } from './BreadcrumbOverrideProvider'
import { CollapsedBreadcrumbMenu } from './CollapsedBreadcrumbMenu'

type BreadcrumbTrailSegmentProps = {
  breadcrumb: BreadcrumbSegment
  className?: string
  isLast: boolean
  separatorClassName?: string
  showSeparator?: boolean
}

export function Breadcrumbs() {
  const pathname = usePathname()
  const { override } = useBreadcrumbOverride()
  const segments = applyBreadcrumbOverride(getBreadcrumbs(pathname), pathname, override)
  const hidden = hiddenBreadcrumbSegments(segments)
  const first = segments[0]
  const last = segments.length > 1 ? segments[segments.length - 1] : undefined

  if (!first) {
    return null
  }

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap md:flex-wrap">
        <BreadcrumbTrailSegment breadcrumb={first} className="shrink-0" isLast={last == null} />
        {hidden.length > 0 ? <CollapsedBreadcrumbSlot segments={hidden} /> : null}
        {last ? (
          <BreadcrumbTrailSegment
            breadcrumb={last}
            className="min-w-0 shrink overflow-hidden"
            isLast
            showSeparator
          />
        ) : null}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

function BreadcrumbTrailSegment({
  breadcrumb,
  className,
  isLast,
  separatorClassName,
  showSeparator = false,
}: BreadcrumbTrailSegmentProps) {
  return (
    <>
      {showSeparator ? <BreadcrumbSeparator className={separatorClassName} /> : null}
      <BreadcrumbItem className={cn('min-w-0', className)}>
        <BreadcrumbItemContent breadcrumb={breadcrumb} isLast={isLast} />
      </BreadcrumbItem>
    </>
  )
}

function CollapsedBreadcrumbSlot({ segments }: { segments: readonly BreadcrumbSegment[] }) {
  return (
    <>
      <BreadcrumbSeparator className="md:hidden" />
      <BreadcrumbItem className="shrink-0 md:hidden">
        <CollapsedBreadcrumbMenu segments={segments} />
      </BreadcrumbItem>
      {segments.map((segment, index) => (
        <BreadcrumbTrailSegment
          breadcrumb={segment}
          className="hidden md:inline-flex"
          isLast={false}
          key={`${segment.label}-${index}`}
          separatorClassName="hidden md:inline-flex"
          showSeparator
        />
      ))}
    </>
  )
}
