import type { TmdbCertificationList, TmdbClient } from '@plotline/shared/tmdb'

// TMDB changes its rating lists rarely, and the response covers every country. A day keeps
// the route from downloading the whole world list for each viewer's page view or refocus.
export const MOVIE_CERTIFICATION_LIST_TTL_MS = 24 * 60 * 60 * 1000

type CachedList = {
  expiresAt: number
  list: Promise<TmdbCertificationList>
}

let cached: CachedList | null = null

/**
 * TMDB's movie certification list for every country, kept in memory per server instance.
 *
 * Concurrent callers share one in-flight request. A failed request is dropped from the
 * cache so the next caller retries instead of replaying the error for the whole TTL. The
 * list is not specific to a viewer, so callers pick their own region from it.
 *
 * @param client - TMDB client used only when the cache is empty or expired
 * @param now - Current time in milliseconds, injectable for tests
 * @returns The parsed `/certification/movie/list` payload
 * @throws Whatever `client.getMovieCertifications` throws, on a cache miss
 */
export function getMovieCertificationList(
  client: Pick<TmdbClient, 'getMovieCertifications'>,
  now: number = Date.now(),
): Promise<TmdbCertificationList> {
  if (cached && cached.expiresAt > now) {
    return cached.list
  }

  const entry: CachedList = {
    expiresAt: now + MOVIE_CERTIFICATION_LIST_TTL_MS,
    list: client.getMovieCertifications(),
  }

  cached = entry

  entry.list.catch(() => {
    if (cached === entry) {
      cached = null
    }
  })

  return entry.list
}

// Test hook: forget the cached list so each spec starts with a miss.
export function resetMovieCertificationListCache(): void {
  cached = null
}
