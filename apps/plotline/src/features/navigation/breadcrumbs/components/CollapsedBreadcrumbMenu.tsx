'use client'

import Link from 'next/link'

import { BreadcrumbEllipsis } from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { BreadcrumbSegment } from '../types'

type CollapsedBreadcrumbMenuProps = {
  segments: readonly BreadcrumbSegment[]
}

export function CollapsedBreadcrumbMenu({ segments }: CollapsedBreadcrumbMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" />}>
        <BreadcrumbEllipsis />
        <span className="sr-only">Toggle menu</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48">
        <DropdownMenuGroup>
          {segments.map((segment, index) => (
            <CollapsedBreadcrumbMenuItem key={`${segment.label}-${index}`} segment={segment} />
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CollapsedBreadcrumbMenuItem({ segment }: { segment: BreadcrumbSegment }) {
  const { href, label } = segment

  if (href) {
    return <DropdownMenuItem render={<Link href={href} />}>{label}</DropdownMenuItem>
  }

  return <DropdownMenuItem disabled>{label}</DropdownMenuItem>
}
