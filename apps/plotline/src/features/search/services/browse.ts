import type { TmdbClient } from '@plotline/shared/tmdb'
import type { TmdbSearchResponse, TmdbSearchResultItem } from '@plotline/shared/tmdb'

import type {
  BrowseMode,
  SearchFilters,
  SearchMediaType,
  SearchSort,
} from '@/features/search/types'

import { capTmdbBrowseTotals } from '@/features/search/services/cap-tmdb-browse-totals'
import { certificationDiscoverParams } from '@/features/search/services/certification-filter'
import { getDiscoverSortParams } from '@/features/search/services/resolve-sort-by'
import { MIN_TMDB_QUERY_LENGTH } from '@/features/search/services/search-filters'

export class BrowseValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BrowseValidationError'
  }
}

/**
 * Loads one TMDB search or discover page for the browse UI.
 *
 * Totals above the page cap are reduced to the pages TMDB will actually serve.
 *
 * @param client - TMDB client
 * @param mode - Title search or filtered discover
 * @param query - Title text; required in search mode
 * @param mediaType - Movie or TV
 * @param filters - Discover filters; ignored in search mode
 * @param sort - Discover sort
 * @param page - Page number, starting at 1
 * @param watchRegion - Region sent with watch providers and movie certifications
 * @returns The tagged page, with totals limited to the fetchable window
 * @throws BrowseValidationError when search mode has no usable query
 */
export async function browseTmdb(
  client: TmdbClient,
  mode: BrowseMode,
  query: string,
  mediaType: SearchMediaType,
  filters: SearchFilters,
  sort: SearchSort,
  page: number,
  watchRegion: string,
): Promise<TmdbSearchResponse> {
  const response =
    mode === 'search'
      ? await searchByMediaType(client, query, mediaType, page)
      : await discoverByMediaType(client, mediaType, filters, sort, page, watchRegion)

  return capTmdbBrowseTotals(response)
}

/**
 * Builds TMDB discover query params from parsed search filters.
 * Keywords use comma-separated `with_keywords` so a title must include every selected keyword.
 * Movie content ratings use an exact `certification` when both bounds match, and a
 * `certification.gte` / `certification.lte` span otherwise. The viewer's region is `certification_country`.
 *
 * @param filters - Parsed discover filters; keyword names are already reduced to ids
 * @param mediaType - Movie or TV, which selects the release-date param names
 * @param watchRegion - Region sent with watch providers and movie content ratings
 * @returns Discover query params without sort
 */
function buildDiscoverParams(
  filters: SearchFilters,
  mediaType: SearchMediaType,
  watchRegion: string,
): Record<string, string> {
  const {
    certificationMax,
    certificationMin,
    genreIds,
    keywordIds,
    providerIds,
    ratingMax,
    ratingMin,
    runtimeMax,
    runtimeMin,
    yearMax,
    yearMin,
  } = filters
  const params: Record<string, string> = {
    ...certificationDiscoverParams(mediaType, { certificationMax, certificationMin }, watchRegion),
  }

  if (genreIds?.length) {
    params.with_genres = genreIds.join('|')
  }

  if (keywordIds?.length) {
    params.with_keywords = keywordIds.join(',')
  }

  if (providerIds?.length) {
    params.with_watch_providers = providerIds.join('|')
    params.with_watch_monetization_types = 'flatrate'
    params.watch_region = watchRegion
  }

  if (ratingMin !== undefined) {
    params['vote_average.gte'] = String(ratingMin)
  }

  if (ratingMax !== undefined) {
    params['vote_average.lte'] = String(ratingMax)
  }

  if (runtimeMin !== undefined) {
    params['with_runtime.gte'] = String(runtimeMin)
  }

  if (runtimeMax !== undefined) {
    params['with_runtime.lte'] = String(runtimeMax)
  }

  if (mediaType === 'movie') {
    if (yearMin !== undefined) {
      params['primary_release_date.gte'] = `${yearMin}-01-01`
    }

    if (yearMax !== undefined) {
      params['primary_release_date.lte'] = `${yearMax}-12-31`
    }
  }

  if (mediaType === 'tv') {
    if (yearMin !== undefined) {
      params['first_air_date.gte'] = `${yearMin}-01-01`
    }

    if (yearMax !== undefined) {
      params['first_air_date.lte'] = `${yearMax}-12-31`
    }
  }

  return params
}

async function discoverByMediaType(
  client: TmdbClient,
  mediaType: SearchMediaType,
  filters: SearchFilters,
  sort: SearchSort,
  page: number,
  watchRegion: string,
): Promise<TmdbSearchResponse> {
  const discoverParams = {
    ...buildDiscoverParams(filters, mediaType, watchRegion),
    ...getDiscoverSortParams(sort, mediaType),
  }

  if (mediaType === 'movie') {
    return tagResponse(await client.discoverMovie(page, discoverParams), 'movie')
  }

  return tagResponse(await client.discoverTv(page, discoverParams), 'tv')
}

async function searchByMediaType(
  client: TmdbClient,
  query: string,
  mediaType: SearchMediaType,
  page: number,
): Promise<TmdbSearchResponse> {
  if (query.length < MIN_TMDB_QUERY_LENGTH) {
    throw new BrowseValidationError(
      `Provide a search query of at least ${MIN_TMDB_QUERY_LENGTH} characters`,
    )
  }

  if (mediaType === 'movie') {
    return tagResponse(await client.searchMovies(query, page), 'movie')
  }

  return tagResponse(await client.searchTv(query, page), 'tv')
}

function tagResponse(response: TmdbSearchResponse, mediaType: SearchMediaType): TmdbSearchResponse {
  return {
    ...response,
    results: tagResults(response.results, mediaType),
  }
}

function tagResults(
  results: TmdbSearchResultItem[],
  mediaType: SearchMediaType,
): TmdbSearchResultItem[] {
  return results.map((result) => ({ ...result, media_type: mediaType }))
}
