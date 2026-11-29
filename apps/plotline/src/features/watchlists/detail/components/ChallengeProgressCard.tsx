'use client'

import type { Watchlist } from '@plotline/payload-types'

import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { ShowIf } from '@/components/utils/ShowIf'
import { cn } from '@/lib/utils'

import { ChallengePaceBadge } from '../../components/ChallengePaceBadge'
import { useChallengePaceDisplay } from '../hooks/use-challenge-pace-display'
import { getChallengeDetailView } from '../services/challenge-detail-view'
import { ChallengePaceToggle } from './ChallengePaceToggle'
import { ReopenChallengeAlert } from './ReopenChallengeAlert'

type ChallengeProgressCardProps = {
  watchlist: Watchlist
}

export function ChallengeProgressCard({ watchlist }: ChallengeProgressCardProps) {
  const { challenge, id, slug, statsCache } = watchlist
  const { display, measureOptions, periodOptions, setMeasure, setPeriod } = useChallengePaceDisplay(
    id,
    challenge,
    statsCache,
  )
  const view = getChallengeDetailView(watchlist, display)
  const destructive = view.paceTone === 'destructive'
  const showMeasure = measureOptions.length > 1

  return (
    <Card aria-label="Challenge progress" role="region">
      <CardHeader>
        <CardTitle className="text-3xl font-semibold tabular-nums">
          {view.progressCompleted}{' '}
          <span className="text-base text-muted-foreground">{view.progressGoal}</span>
        </CardTitle>
        <CardAction className="flex items-center gap-2">
          <ChallengePaceBadge label={view.paceLabel} tone={view.paceTone} />
          <ShowIf condition={view.unfinishedTitlesSinceCompletion > 0}>
            <ReopenChallengeAlert
              newTitlesSinceCompletion={view.newTitlesSinceCompletion}
              slug={slug}
              unfinishedTitlesSinceCompletion={view.unfinishedTitlesSinceCompletion}
            />
          </ShowIf>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Progress
          aria-label={view.progressLabel}
          indicatorClassName={cn(destructive && 'bg-destructive')}
          max={100}
          trackClassName="h-2"
          value={view.percentComplete}
        />
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <ShowIf condition={showMeasure}>
              <ChallengePaceToggle
                label="Pace units"
                onChange={setMeasure}
                options={measureOptions}
                value={display.measure}
              />
            </ShowIf>
            <ChallengePaceToggle
              label="Pace period"
              onChange={setPeriod}
              options={periodOptions}
              value={display.period}
            />
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
            {view.paceRates.map((item) => (
              <div className="flex min-w-0 flex-col gap-1" key={item.label}>
                <dt className="text-xs tracking-wide text-nowrap text-muted-foreground uppercase">
                  {item.label}
                </dt>
                <dd className="text-sm font-medium">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
          {view.meta.map((item) => (
            <div className="flex min-w-0 flex-col gap-1" key={item.label}>
              <dt className="text-xs tracking-wide text-muted-foreground uppercase">
                {item.label}
              </dt>
              <dd className="text-sm font-medium">{item.value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
