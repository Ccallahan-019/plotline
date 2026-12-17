import 'server-only'

import type { Media } from '@plotline/payload-types'

import {
  createTmdbClient,
  mapMovieDetailsToUpsertInput,
  mapTvDetailsToUpsertInput,
} from '@plotline/shared/tmdb'

import { payloadFetch } from '@/lib/payload/payload-fetch'

import type { CatalogMediaUpsert } from './parse-catalog-media-upsert'

/**
 * Creates or refreshes the catalog row for a TMDB title.
 *
 * Loads movie or TV details, maps them the same way add-to-list does, then
 * posts that payload to Payload `/api/tmdb/upsert` — the catalog write the
 * title page uses. This does not create a library item.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param input - TMDB id and `movie` or `tv`
 * @returns The created or updated media document
 * @throws {Error} When TMDB is not configured
 * @throws {TmdbError} When TMDB rejects the details request
 * @throws {PayloadClientError} When the catalog upsert fails
 */
export async function upsertCatalogMedia(
  clerkUserId: string,
  input: CatalogMediaUpsert,
): Promise<Media> {
  const accessToken = process.env.TMDB_READ_ACCESS_TOKEN

  if (!accessToken) {
    throw new Error('TMDB is not configured')
  }

  const { mediaType, tmdbId } = input
  const client = createTmdbClient(accessToken)
  const upsertInput =
    mediaType === 'movie'
      ? mapMovieDetailsToUpsertInput(await client.getMovieDetails(tmdbId))
      : mapTvDetailsToUpsertInput(await client.getTvDetails(tmdbId))
  const result = await payloadFetch<{ doc: Media }>('/api/tmdb/upsert', {
    body: upsertInput,
    clerkUserId,
    method: 'POST',
  })

  return result.doc
}
