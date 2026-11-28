import { CirclePause, List, LucideIcon, Plus } from 'lucide-react'

import { ButtonLink } from '@/components/buttons/ButtonLink'

import { DashboardWidgetEmpty } from '../../state/DashboardWidgetEmpty'

const NEW_CHALLENGE_HREF = '/dashboard/watchlists/new?challenge=1'
const CHALLENGES_HREF = '/dashboard/challenges'

type ChallengeSpotlightEmptyReason = 'inactive' | 'none'

const EMPTY_STATES: Record<
  ChallengeSpotlightEmptyReason,
  { description: string; icon?: LucideIcon; title: string }
> = {
  inactive: {
    description: 'Create a new challenge or start an existing one to see it here.',
    icon: CirclePause,
    title: 'No Active Challenges',
  },
  none: {
    description: 'Create a challenge to track a goal through a due date.',
    title: 'No Challenges Found',
  },
}

type DashboardChallengeSpotlightEmptyProps = {
  reason: ChallengeSpotlightEmptyReason
}

export function DashboardChallengeSpotlightEmpty({
  reason,
}: DashboardChallengeSpotlightEmptyProps) {
  const { description, icon, title } = EMPTY_STATES[reason]

  return (
    <DashboardWidgetEmpty description={description} icon={icon} title={title}>
      <div className="flex gap-2">
        <ButtonLink href={NEW_CHALLENGE_HREF} size="sm" variant="outline">
          <Plus data-icon="inline-start" />
          New Challenge
        </ButtonLink>
        {reason === 'inactive' && (
          <ButtonLink href={CHALLENGES_HREF} size="sm" variant="outline">
            <List data-icon="inline-start" />
            View Challenges
          </ButtonLink>
        )}
      </div>
    </DashboardWidgetEmpty>
  )
}
