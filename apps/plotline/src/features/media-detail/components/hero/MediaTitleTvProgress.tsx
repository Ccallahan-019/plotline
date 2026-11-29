import { ProgressLabel } from '@/components/ui/progress'
import { Progress } from '@/components/ui/progress'

import { type TvWatchProgress } from '../../services/format-media-title'

type MediaTitleTvProgressProps = {
  progress: null | TvWatchProgress
}

export function MediaTitleTvProgress({ progress }: MediaTitleTvProgressProps) {
  if (progress == null || progress.episodeCount == null) {
    return null
  }

  const watchedLabel = `${progress.episodesWatched} of ${progress.episodeCount} episodes`
  const barValue = Math.min(progress.episodesWatched, progress.episodeCount)

  return (
    <Progress
      aria-label={watchedLabel}
      className="max-w-3xl flex-col-reverse"
      max={progress.episodeCount}
      value={barValue}
    >
      <div className="flex justify-between gap-3">
        <ProgressLabel>{watchedLabel}</ProgressLabel>
        <ProgressLabel>
          Up Next S{progress.upNextSeason} E{progress.upNextEpisode}
        </ProgressLabel>
      </div>
    </Progress>
  )
}
