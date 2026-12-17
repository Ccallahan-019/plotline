import type { MediaType } from '@plotline/shared/constants'

export type CatalogMediaUpsert = {
  mediaType: MediaType
  tmdbId: number
}

export type CatalogMediaUpsertParseResult =
  | { error: string; ok: false }
  | { ok: true; value: CatalogMediaUpsert }

const UPSERT_FIELDS = new Set(['mediaType', 'tmdbId'])

export type CatalogUpsertTmdbError = {
  error: string
  status: number
}

/**
 * HTTP error for a TMDB failure during catalog upsert.
 *
 * A missing title stays 404. An upstream 5xx becomes 502 so the client does
 * not treat TMDB's outage as this app's. Any other TMDB status passes through.
 *
 * @param status - Status from `TmdbError`
 * @returns The JSON error and HTTP status for the BFF response
 */
export function catalogUpsertTmdbError(status: number): CatalogUpsertTmdbError {
  if (status === 404) {
    return { error: 'Title not found', status: 404 }
  }

  return {
    error: 'TMDB request failed',
    status: status >= 500 ? 502 : status,
  }
}

/**
 * Reads a catalog upsert request.
 *
 * The client sends a TMDB id and type. The server loads the details and writes
 * the catalog row. Extra fields are rejected so this route cannot create a
 * library item or set review text.
 *
 * @param body - Parsed JSON body
 * @returns The title to upsert, or a message for a 400 response
 */
export function parseCatalogMediaUpsertBody(body: unknown): CatalogMediaUpsertParseResult {
  if (!isRecord(body)) {
    return { error: 'Request body must be an object', ok: false }
  }

  if (Object.keys(body).some((key) => !UPSERT_FIELDS.has(key))) {
    return { error: 'Only mediaType and tmdbId can be set', ok: false }
  }

  const { mediaType, tmdbId } = body

  if (mediaType !== 'movie' && mediaType !== 'tv') {
    return { error: 'mediaType must be movie or tv', ok: false }
  }

  if (!isPositiveId(tmdbId)) {
    return { error: 'tmdbId is required', ok: false }
  }

  return {
    ok: true,
    value: { mediaType, tmdbId },
  }
}

// True when `value` is a positive integer id.
function isPositiveId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1
}

// True when `value` is a plain object.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
