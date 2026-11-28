import { LucideIcon, MailQuestionMark } from 'lucide-react'
import { PropsWithChildren } from 'react'

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

type DashboardWidgetEmptyProps = PropsWithChildren<{
  description: string
  icon?: LucideIcon
  title: string
}>

export function DashboardWidgetEmpty({
  children,
  description,
  icon = MailQuestionMark,
  title,
}: DashboardWidgetEmptyProps) {
  const Icon = icon

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  )
}
