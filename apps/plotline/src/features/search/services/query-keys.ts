import type { MediaFilters } from '@/features/media-grid/filters/types'
import type { BrowseMode, SearchMediaType, SearchSort } from '@/features/search/types'

import { toTmdbDiscoverFilters } from '@/features/media-grid/filters/services/normalize-filters'

export const searchQueryKeys = {
  tmdbGenres: () => ['tmdb-genres'] as const,
  // TMDB keyword search is case-insensitive, so case variants share one cache entry.
  tmdbKeywords: (query: string) => ['tmdb-keywords', query.toLowerCase()] as const,
  // `current` is used until watch providers report a region. A concrete code is that profile region.
  tmdbMovieCertifications: (region?: string) =>
    ['tmdb-movie-certifications', region ?? 'current'] as const,
  tmdbSearch: (
    mode: BrowseMode,
    q: string,
    mediaType: SearchMediaType,
    filters: MediaFilters,
    sort: SearchSort,
    page: number,
  ) => ['tmdb-search', mode, q, mediaType, toTmdbDiscoverFilters(filters), sort, page] as const,
  tmdbWatchProviders: (mediaType: SearchMediaType) => ['tmdb-watch-providers', mediaType] as const,
  // No ids is the prefix. A sorted id list is one selection's count query.
  watchlistMembershipCounts: (libraryItemIds?: readonly number[]) =>
    libraryItemIds == null
      ? (['watchlist-membership-counts'] as const)
      : (['watchlist-membership-counts', libraryItemIds] as const),
} as const
