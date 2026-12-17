import type { Media } from '@plotline/payload-types'

import { fetchJson } from '@/lib/api/fetch-json'

import type { CatalogMediaUpsert } from './parse-catalog-media-upsert'

/**
 * Upserts a TMDB title into the catalog.
 *
 * Sends `POST /api/tmdb/upsert` with the id and type. The server loads the
 * details and writes the media row. No library row is created.
 *
 * @param input - TMDB id and `movie` or `tv`
 * @returns The created or updated media document
 * @throws {FetchJsonError} When the BFF or Payload rejects the upsert
 */
export async function postCatalogMediaUpsert(input: CatalogMediaUpsert): Promise<Media> {
  const result = await fetchJson<{ media: Media }>('/api/tmdb/upsert', {
    body: JSON.stringify(input),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  })

  return result.media
}
