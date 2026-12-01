import { useMemo } from 'react'

import type { FilterCheckboxItem } from '@/features/media-grid/filters/types'

import {
  mergedWatchProviders,
  watchProviderNameById,
} from '@/features/media-grid/filters/services/catalog-filter-options'
import { useTmdbGenres } from '@/features/search/hooks/use-tmdb-genres'
import { useTmdbWatchProviders } from '@/features/search/hooks/use-tmdb-watch-providers'

export type CatalogFilterContext = {
  genreNameById: Map<number, string>
  genres: FilterCheckboxItem[]
  providerNameById: Map<number, string>
  providerRegion?: string
  providers: FilterCheckboxItem[]
}

/**
 * Genre and streaming options for catalog filters on the library and watchlists.
 *
 * Loads movie and TV genres together, and movie and TV watch providers together.
 * Providers are merged by id. The region label uses the movie list when that
 * response includes a region, and the TV list when the movie list does not.
 *
 * @returns Checkbox rows, display names, and the watch region the filter sheet renders
 */
export function useCatalogFilterContext(): CatalogFilterContext {
  const { genreNameById, mergedGenres } = useTmdbGenres()
  const { data: movieProviders } = useTmdbWatchProviders('movie')
  const { data: tvProviders } = useTmdbWatchProviders('tv')

  return useMemo(() => {
    const providers = mergedWatchProviders(
      movieProviders?.providers ?? [],
      tvProviders?.providers ?? [],
    )

    return {
      genreNameById,
      genres: mergedGenres,
      providerNameById: watchProviderNameById(providers),
      providerRegion: movieProviders?.region ?? tvProviders?.region,
      providers,
    }
  }, [genreNameById, mergedGenres, movieProviders, tvProviders])
}
