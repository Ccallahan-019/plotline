import type { Media } from '@plotline/payload-types'

import { useWatchedEpisodes } from '@/features/library/watch-events/hooks/use-watched-episodes'

import { seasonPipProgress, type SeasonPipProgress } from '../services/continue-watching'

type ContinueWatchingSeasonPipsResult = {
  episodeCount: null | number
  isLoading: boolean
  progress: null | SeasonPipProgress
}

type UseContinueWatchingSeasonPipsOptions = {
  episode: number
  libraryItemId: number
  season: number
  seasonEpisodeCounts: NonNullable<Media['tvMeta']>['seasonEpisodeCounts']
}

/**
 * Season pips for the up-next episode on the continue-watching hero.
 *
 * The watched-episodes query stays off when the season length is unknown.
 * `progress` stays null until that query has data, so a load is not shown as
 * zero episodes watched. `isLoading` is true only while that query is in flight
 * and the season length is already known, so the hero can reserve the pip row.
 *
 * @param options.episode - Up-next episode number
 * @param options.libraryItemId - Library item whose watched pairs to load
 * @param options.season - Up-next season number
 * @param options.seasonEpisodeCounts - Per-season lengths from catalog metadata
 * @returns Pip progress when watched pairs are known, the episode count for a placeholder, and whether that query is still loading
 */
export function useContinueWatchingSeasonPips(
  options: UseContinueWatchingSeasonPipsOptions,
): ContinueWatchingSeasonPipsResult {
  const { episode, libraryItemId, season, seasonEpisodeCounts } = options
  const layout = seasonPipProgress({
    episode,
    season,
    seasonEpisodeCounts,
    watched: [],
  })
  const watched = useWatchedEpisodes(libraryItemId, { enabled: layout != null })
  const watchedEpisodes = watched.data
  const progress =
    layout != null && watchedEpisodes != null
      ? seasonPipProgress({
          episode,
          season,
          seasonEpisodeCounts,
          watched: watchedEpisodes,
        })
      : null

  return {
    episodeCount: layout?.episodeCount ?? null,
    isLoading: layout != null && watched.isLoading,
    progress,
  }
}
