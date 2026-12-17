'use client'

import { Ellipsis } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type RatingsRowMenuProps = {
  disabled: boolean
  href: string
  onRemove: () => void
  title: string
}

export function RatingsRowMenu({ disabled, href, onRemove, title }: RatingsRowMenuProps) {
  function handleRemove() {
    onRemove()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`More actions for ${title}`}
            size="icon-sm"
            type="button"
            variant="ghost"
          />
        }
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href={href} />}>View Title Details</DropdownMenuItem>
          <DropdownMenuItem disabled={disabled} onClick={handleRemove} variant="destructive">
            Remove Rating
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
