'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { ShowIf } from '@/components/utils/ShowIf'
import { useEpisodeTitle } from '@/features/dashboard/hooks/use-episode-title'
import {
  continueWatchingEpisodeLookup,
  ContinueWatchingHero,
  continueWatchingHeroDetail,
} from '@/features/dashboard/services/continue-watching'

type ContinueWatchingHeroDetailProps = {
  hero: ContinueWatchingHero
}

export function ContinueWatchingHeroDetail({ hero }: ContinueWatchingHeroDetailProps) {
  const { episodeLabel, lastWatchedLabel, statusLabel } = continueWatchingHeroDetail(
    hero,
    new Date(),
  )
  const { isLoading, title } = useEpisodeTitle(continueWatchingEpisodeLookup(hero))

  if (episodeLabel == null && lastWatchedLabel == null && statusLabel == null) {
    return null
  }

  return (
    <div className="flex flex-col gap-0.5">
      <ShowIf condition={episodeLabel != null}>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <p className="text-base">{episodeLabel}</p>
          <ContinueWatchingEpisodeTitle isLoading={isLoading} title={title} />
        </div>
      </ShowIf>
      <ShowIf condition={statusLabel != null}>
        <p className="text-sm text-muted-foreground">{statusLabel}</p>
      </ShowIf>
      <ShowIf condition={lastWatchedLabel != null}>
        <p className="text-sm text-muted-foreground">{lastWatchedLabel}</p>
      </ShowIf>
    </div>
  )
}

function ContinueWatchingEpisodeTitle({
  isLoading,
  title,
}: {
  isLoading: boolean
  title: null | string
}) {
  if (isLoading) {
    return <Skeleton aria-hidden className="h-4 w-36 self-center" />
  }

  if (title == null) {
    return null
  }

  return <p className="text-base text-muted-foreground">{title}</p>
}
