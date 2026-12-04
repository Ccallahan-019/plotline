import 'server-only'

import type { Media, WatchlistMembership } from '@plotline/payload-types'

import type { FlatrateProviderMediaRow } from '@/features/library/services/ensure-flatrate-provider-keys'

import { refreshFlatrateProviderKeys } from '@/features/library/services/ensure-flatrate-provider-keys'
import { getWatchlistBySlug } from '@/features/watchlists/services/get-watchlists'
import { appendInFilter } from '@/lib/payload/append-in-filter'
import { fetchAllPages } from '@/lib/payload/fetch-all-pages'
import { payloadFetch, type PayloadPaginatedDocs } from '@/lib/payload/payload-fetch'

import type { WatchlistWatchProviders } from '../types'

import { getWatchlistDetailMemberships } from './get-watchlist-detail-memberships'
import { getMembershipLibraryItem, getMembershipMedia } from './membership-media'

/** Ids on one Payload GET, so a long `where[id][in]` list stays within the query string. */
const WATCHLIST_PROVIDER_PAGE_SIZE = 100

type CatalogMediaSnapshot = {
  id: number
  mediaType: FlatrateProviderMediaRow['mediaType']
  tmdbId: number
  watchProvidersSyncedAt?: null | string
}

type CollectedWatchlistMedia = {
  rows: FlatrateProviderMediaRow[]
  unresolvedIds: number[]
}

type MediaProviderKeys = {
  flatrateProviderKeys?: null | string[]
  id: number
}

/**
 * Refreshes flatrate snapshots for every title on a watchlist and returns the stored keys.
 *
 * Memberships are loaded with media populated. A relation that is only an id is loaded
 * before the refresh. `refreshFlatrateProviderKeys` writes keys for stale rows, so the
 * keys returned here are read after that write. A missing watchlist returns `null`.
 * A missing catalog row, or TMDB not being configured, rejects the call. A single title
 * whose provider fetch or write fails is logged and keeps its stored keys.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param slug - Watchlist slug from the route
 * @returns Keys by media id, or `null` when this profile has no list with that slug
 * @throws When a membership has no media, a catalog row is missing, or TMDB is not configured
 */
export async function getWatchlistWatchProviders(
  clerkUserId: string,
  slug: string,
): Promise<null | WatchlistWatchProviders> {
  const watchlist = await getWatchlistBySlug(clerkUserId, slug)

  if (!watchlist) {
    return null
  }

  const memberships = await getWatchlistDetailMemberships(clerkUserId, watchlist.id)
  const { rows, unresolvedIds } = collectWatchlistMedia(memberships)
  const loadedRows = await loadUnresolvedMediaRows(clerkUserId, unresolvedIds)
  const mediaRows = [...rows, ...loadedRows]

  const failures = await refreshFlatrateProviderKeys(clerkUserId, mediaRows)

  // A title TMDB cannot answer for keeps its stored keys and simply may not match. It
  // must not block the filter for every other title on the list.
  for (const failure of failures) {
    console.error('Flatrate provider refresh failed for a watchlist title', failure)
  }

  return {
    keysByMediaId: await loadFlatrateProviderKeysByMediaId(
      clerkUserId,
      mediaRows.map((row) => row.id),
    ),
  }
}

// Splits ids so each Payload GET stays within one page and a short query string.
function chunkNumbers(values: readonly number[], size: number): number[][] {
  const chunks: number[][] = []

  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size))
  }

  return chunks
}

/**
 * Catalog rows already populated on the memberships, plus ids that still need a load.
 *
 * The same media id is kept once. A membership with no media id rejects the refresh
 * instead of returning a snapshot that would hide that title.
 *
 * @param memberships - Detail memberships, normally at depth 2
 * @returns Populated rows and catalog ids that were only numbers
 * @throws When a membership's library item or media cannot be resolved to an id
 */
function collectWatchlistMedia(memberships: readonly WatchlistMembership[]): CollectedWatchlistMedia {
  const rows: FlatrateProviderMediaRow[] = []
  const unresolvedIds: number[] = []
  const seen = new Set<number>()

  for (const membership of memberships) {
    const media = getMembershipMedia(membership)

    if (media) {
      if (!seen.has(media.id)) {
        seen.add(media.id)
        rows.push(flatrateProviderMediaRow(media))
      }

      continue
    }

    const mediaId = unresolvedMediaId(membership)

    if (mediaId == null) {
      throw new Error(`Membership ${membership.id} is missing media`)
    }

    if (!seen.has(mediaId)) {
      seen.add(mediaId)
      unresolvedIds.push(mediaId)
    }
  }

  return { rows, unresolvedIds }
}

// Snapshot fields the provider refresh reads from a populated media document.
function flatrateProviderMediaRow(media: Media): FlatrateProviderMediaRow {
  const { id, mediaType, tmdbId, watchProvidersSyncedAt } = media

  return { id, mediaType, tmdbId, watchProvidersSyncedAt }
}

// Snapshot fields from a media document loaded by id.
function flatrateProviderMediaRowFromSnapshot(media: CatalogMediaSnapshot): FlatrateProviderMediaRow {
  const { id, mediaType, tmdbId, watchProvidersSyncedAt } = media

  return { id, mediaType, tmdbId, watchProvidersSyncedAt }
}

/**
 * Flatrate keys stored on the catalog rows, read after the snapshot refresh.
 *
 * An empty list means the title was checked and has no flatrate offer. A requested
 * id that Payload does not return rejects the call.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param mediaIds - Catalog ids whose keys the caller needs
 * @returns Keys keyed by media id, in the order Payload stored them
 * @throws When one of `mediaIds` is missing
 */
async function loadFlatrateProviderKeysByMediaId(
  clerkUserId: string,
  mediaIds: readonly number[],
): Promise<Record<string, string[]>> {
  const keysByMediaId: Record<string, string[]> = {}

  if (mediaIds.length === 0) {
    return keysByMediaId
  }

  for (const idChunk of chunkNumbers(mediaIds, WATCHLIST_PROVIDER_PAGE_SIZE)) {
    const docs = await fetchAllPages<MediaProviderKeys>(
      (page) =>
        payloadFetch<PayloadPaginatedDocs<MediaProviderKeys>>('/api/media', {
          clerkUserId,
          method: 'GET',
          searchParams: mediaSearchParams(idChunk, page, ['flatrateProviderKeys', 'id']),
        }),
      '/api/media',
    )

    for (const doc of docs) {
      const { flatrateProviderKeys, id } = doc

      keysByMediaId[String(id)] = flatrateProviderKeys == null ? [] : [...flatrateProviderKeys]
    }
  }

  for (const mediaId of mediaIds) {
    if (keysByMediaId[String(mediaId)] == null) {
      throw new Error(`Media ${mediaId} was not found`)
    }
  }

  return keysByMediaId
}

/**
 * Catalog rows for memberships whose media relation was only an id.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param mediaIds - Catalog ids missing from the membership payload
 * @returns Rows in `mediaIds` order
 * @throws When Payload does not return one of the ids
 */
async function loadUnresolvedMediaRows(
  clerkUserId: string,
  mediaIds: readonly number[],
): Promise<FlatrateProviderMediaRow[]> {
  if (mediaIds.length === 0) {
    return []
  }

  const rowsById = new Map<number, FlatrateProviderMediaRow>()

  for (const idChunk of chunkNumbers(mediaIds, WATCHLIST_PROVIDER_PAGE_SIZE)) {
    const docs = await fetchAllPages<CatalogMediaSnapshot>(
      (page) =>
        payloadFetch<PayloadPaginatedDocs<CatalogMediaSnapshot>>('/api/media', {
          clerkUserId,
          method: 'GET',
          searchParams: mediaSearchParams(idChunk, page, [
            'id',
            'mediaType',
            'tmdbId',
            'watchProvidersSyncedAt',
          ]),
        }),
      '/api/media',
    )

    for (const doc of docs) {
      const row = flatrateProviderMediaRowFromSnapshot(doc)

      rowsById.set(row.id, row)
    }
  }

  return mediaIds.map((mediaId) => {
    const row = rowsById.get(mediaId)

    if (row == null) {
      throw new Error(`Media ${mediaId} was not found`)
    }

    return row
  })
}

/**
 * Payload params for one page of catalog rows.
 *
 * @param mediaIds - Ids this page is allowed to return
 * @param page - 1-based page inside that id list
 * @param select - Fields the caller reads
 * @returns REST params, including `where[id][in]`
 */
function mediaSearchParams(
  mediaIds: readonly number[],
  page: number,
  select: readonly string[],
): Record<string, number | string> {
  const searchParams: Record<string, number | string> = {
    depth: 0,
    limit: WATCHLIST_PROVIDER_PAGE_SIZE,
    page,
    ...selectSearchParams(select),
  }

  appendInFilter(searchParams, 'id', mediaIds)

  return searchParams
}

// `select[field]=true` pairs so Payload returns only the fields this refresh reads.
function selectSearchParams(select: readonly string[]): Record<string, string> {
  return Object.fromEntries(select.map((field) => [`select[${field}]`, 'true']))
}

// Catalog id when the membership populated the library item but not the media document.
function unresolvedMediaId(membership: WatchlistMembership): null | number {
  const libraryItem = getMembershipLibraryItem(membership)

  if (libraryItem == null) {
    return null
  }

  const { media } = libraryItem

  return typeof media === 'number' ? media : null
}
