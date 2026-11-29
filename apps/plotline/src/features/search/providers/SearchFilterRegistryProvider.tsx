'use client'

import { type PropsWithChildren, useMemo } from 'react'

import { TMDB_FILTER_DEFINITIONS } from '@/features/media-grid/filters/definitions/default-registry'
import { FilterRegistryProvider } from '@/features/media-grid/filters/providers/FilterRegistryProvider'

import { useClearUnavailableCertificationBounds } from '../hooks/use-clear-unavailable-certification-bounds'
import { useTmdbMovieCertifications } from '../hooks/use-tmdb-movie-certifications'
import { useMediaType } from './MediaTypeProvider'
import { useTmdbGenres } from './TmdbGenresProvider'
import { useTmdbWatchProviders } from './TmdbWatchProvidersProvider'

const EMPTY_CERTIFICATIONS: { certification: string; order: number }[] = []

export function SearchFilterRegistryProvider({ children }: PropsWithChildren) {
  const { mediaType } = useMediaType()
  const { discoverGenres, genreNameById } = useTmdbGenres()
  const { providerNameById, providers, region } = useTmdbWatchProviders()
  const {
    certifications,
    isAwaitingList,
    isError: isCertificationError,
    region: certificationRegion,
  } = useTmdbMovieCertifications(mediaType === 'movie')
  const movieCertifications = mediaType === 'movie' ? certifications : EMPTY_CERTIFICATIONS

  // Only a settled movie list may remove bounds. Loading, a failed request and TV keep them.
  useClearUnavailableCertificationBounds(
    movieCertifications,
    mediaType !== 'movie' || isAwaitingList || isCertificationError,
  )

  const context = useMemo(
    () => ({
      certificationRegion: mediaType === 'movie' ? certificationRegion : undefined,
      certifications: movieCertifications,
      genreNameById,
      genres: discoverGenres,
      providerNameById,
      providerRegion: region,
      providers: providers.map((provider) => ({
        id: provider.id,
        name: provider.name,
      })),
    }),
    [
      certificationRegion,
      discoverGenres,
      genreNameById,
      mediaType,
      movieCertifications,
      providerNameById,
      providers,
      region,
    ],
  )

  return (
    <FilterRegistryProvider context={context} definitions={TMDB_FILTER_DEFINITIONS}>
      {children}
    </FilterRegistryProvider>
  )
}
