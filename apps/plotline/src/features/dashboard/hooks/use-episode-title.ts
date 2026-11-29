import { useTvSeasonEpisodes } from '@/features/library/log-watch/hooks/use-tv-season-episodes'

import { type WatchedEpisodeLookup, watchedEpisodeTitle } from '../services/episode-title'

type EpisodeTitleResult = {
  isLoading: boolean
  title: null | string
}

/**
 * TMDB title for one episode, when the season details include a name.
 *
 * Shares the log-watch season cache. The query stays off until `lookup` has a
 * series id and season number. A missing or blank TMDB name leaves `title`
 * null. `isLoading` is true only while that query is in flight, so a film or a
 * cached season does not show a placeholder.
 *
 * @param lookup - Season, episode, and TMDB series id; null skips the fetch
 * @returns The trimmed episode title, and whether the season query is still loading
 */
export function useEpisodeTitle(lookup: null | WatchedEpisodeLookup): EpisodeTitleResult {
  const season = useTvSeasonEpisodes(lookup?.tmdbId, lookup?.season, {
    enabled: lookup != null,
  })

  return {
    isLoading: lookup != null && season.isLoading,
    title: watchedEpisodeTitle(lookup, season.data?.episodes),
  }
}
