import 'server-only'

import type { LibraryItem, Media } from '@plotline/payload-types'
import type { MediaType } from '@plotline/shared/constants'
import type { TmdbClient, TmdbTitleWatchProviders } from '@plotline/shared/tmdb'

import { flatrateProviderKeysFromTitleProviders } from '@plotline/shared/catalog-filters'
import { createTmdbClient } from '@plotline/shared/tmdb'

import { payloadFetch } from '@/lib/payload/payload-fetch'

/** How long a stored flatrate snapshot is reused before TMDB is called again. */
export const WATCH_PROVIDERS_TTL_MS = 24 * 60 * 60 * 1000

const FLATRATE_PROVIDER_FETCH_CONCURRENCY = 4

export type FlatrateProviderMediaRow = {
  id: number
  mediaType: MediaType
  tmdbId: number
  watchProvidersSyncedAt?: null | string
}

type TitleWatchProvidersClient = Pick<
  TmdbClient,
  'getMovieTitleWatchProviders' | 'getTvTitleWatchProviders'
>

/**
 * Stores flatrate provider keys for catalog rows whose snapshot is at least 24 hours old.
 *
 * Each country's flatrate offers are kept, as `REGION:id` keys. Duplicate media ids are
 * refreshed once. The newest trusted snapshot is kept, so a copy younger than 24 hours
 * skips the fetch. Rows are fetched four at a time. A TMDB or write failure rejects the
 * call. A timestamp is stored only after that title's provider fetch succeeds.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param rows - Catalog rows to refresh
 * @throws {Error} When TMDB is not configured, a provider fetch fails, or the media update fails
 */
export async function ensureFlatrateProviderKeys(
  clerkUserId: string,
  rows: readonly FlatrateProviderMediaRow[],
): Promise<void> {
  const [failure] = await refreshFlatrateProviderKeys(clerkUserId, rows)

  if (failure !== undefined) {
    throw failure
  }
}

/**
 * Refreshes one catalog row after a library write.
 *
 * The catalog row is always loaded by id, including when the relation is already
 * populated, so the refresh uses the stored snapshot. The library write still
 * succeeds when the snapshot cannot be refreshed.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param media - Library item media relation, either an id or the catalog row
 */
export async function ensureFlatrateProviderKeysForMedia(
  clerkUserId: string,
  media: LibraryItem['media'],
): Promise<void> {
  try {
    const row = await resolveFlatrateProviderMediaRow(clerkUserId, media)

    await ensureFlatrateProviderKeys(clerkUserId, [row])
  } catch (error) {
    console.error(error)
  }
}

/**
 * Refreshes several catalog rows after a batch write, four at a time.
 *
 * Each row follows `ensureFlatrateProviderKeysForMedia`, so a title that fails is
 * logged and the rest still refresh.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param mediaIds - Catalog ids to refresh
 */
export async function ensureFlatrateProviderKeysForMediaIds(
  clerkUserId: string,
  mediaIds: readonly number[],
): Promise<void> {
  await mapWithConcurrency(mediaIds, FLATRATE_PROVIDER_FETCH_CONCURRENCY, (mediaId) =>
    ensureFlatrateProviderKeysForMedia(clerkUserId, mediaId),
  )
}

/**
 * True when a flatrate snapshot was stored less than 24 hours ago.
 *
 * A missing, unparseable, or future timestamp is stale, so the title is fetched.
 *
 * @param watchProvidersSyncedAt - ISO timestamp from the media row
 * @param now - Clock time in milliseconds
 * @returns Whether the row can be skipped
 */
export function isWatchProvidersSnapshotFresh(
  watchProvidersSyncedAt: null | string | undefined,
  now: number,
): boolean {
  const syncedAt = validWatchProvidersSyncedAt(watchProvidersSyncedAt, now)

  if (syncedAt == null) {
    return false
  }

  return now - syncedAt < WATCH_PROVIDERS_TTL_MS
}

/**
 * Stores flatrate provider keys for stale catalog rows and reports per-title failures.
 *
 * Same refresh as `ensureFlatrateProviderKeys`, but a title whose TMDB fetch or write
 * fails does not reject the call, so one bad title cannot block a list-wide read. The
 * failed title is not stamped, so the next call tries it again, and any keys already
 * stored for it are left in place. Callers decide whether to log the failures.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param rows - Catalog rows to refresh
 * @returns The errors from titles that failed, in no fixed order. Empty when all succeeded
 * @throws {Error} When TMDB is not configured and at least one row is stale
 */
export async function refreshFlatrateProviderKeys(
  clerkUserId: string,
  rows: readonly FlatrateProviderMediaRow[],
): Promise<unknown[]> {
  const now = Date.now()
  const uniqueRows = dedupeFlatrateProviderRows(rows, now)
  const staleRows = uniqueRows.filter(
    (row) => !isWatchProvidersSnapshotFresh(row.watchProvidersSyncedAt, now),
  )

  if (staleRows.length === 0) {
    return []
  }

  const client = createConfiguredTmdbClient()

  return syncFlatrateProviderRows(client, clerkUserId, staleRows)
}

// Builds the service-role TMDB client. Called only when at least one row needs a fetch.
function createConfiguredTmdbClient(): TmdbClient {
  const accessToken = process.env.TMDB_READ_ACCESS_TOKEN

  if (!accessToken) {
    throw new Error('TMDB is not configured')
  }

  return createTmdbClient(accessToken)
}

/**
 * One catalog row per media id.
 *
 * The newest trusted snapshot is kept. A copy younger than 24 hours wins over a stale,
 * missing, or future timestamp, and that id is not fetched. The first row is kept when
 * both copies have the same trusted time.
 *
 * @param rows - Catalog rows that may repeat an id
 * @param now - Clock time in milliseconds, used to tell a fresh snapshot from a stale one
 * @returns Rows with duplicate ids removed
 */
function dedupeFlatrateProviderRows(
  rows: readonly FlatrateProviderMediaRow[],
  now: number,
): FlatrateProviderMediaRow[] {
  const rowsById = new Map<number, FlatrateProviderMediaRow>()

  for (const row of rows) {
    const { id } = row
    const current = rowsById.get(id)

    if (current == null || prefersNewerFlatrateProviderRow(row, current, now)) {
      rowsById.set(id, row)
    }
  }

  return [...rowsById.values()]
}

/**
 * Flatrate offers for one title.
 *
 * @param client - TMDB client
 * @param row - Catalog row selecting the movie or TV providers route
 * @returns The parsed watch-provider payload for every country
 */
async function fetchTitleWatchProviders(
  client: TitleWatchProvidersClient,
  row: FlatrateProviderMediaRow,
): Promise<TmdbTitleWatchProviders> {
  const { mediaType, tmdbId } = row

  if (mediaType === 'movie') {
    return client.getMovieTitleWatchProviders(tmdbId)
  }

  return client.getTvTitleWatchProviders(tmdbId)
}

// Reads the fields the snapshot refresh needs from a catalog document.
function flatrateProviderMediaRow(media: Media): FlatrateProviderMediaRow {
  const { id, mediaType, tmdbId, watchProvidersSyncedAt } = media

  return { id, mediaType, tmdbId, watchProvidersSyncedAt }
}

// Payload find-by-id returns the document itself.
async function loadFlatrateProviderMediaRow(
  clerkUserId: string,
  mediaId: number,
): Promise<FlatrateProviderMediaRow> {
  const media = await payloadFetch<Media>(mediaPath(mediaId), {
    clerkUserId,
    method: 'GET',
    searchParams: { depth: 0 },
  })

  return flatrateProviderMediaRow(media)
}

// Runs `worker` over `items`, with at most `limit` calls in flight.
async function mapWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0 || limit <= 0) {
    return
  }

  let nextIndex = 0

  // Claims the next item before awaiting so only `limit` calls run at once.
  async function run(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex
      nextIndex += 1
      const item = items[current]

      if (item === undefined) {
        continue
      }

      await worker(item)
    }
  }

  const workerCount = Math.min(limit, items.length)

  await Promise.all(Array.from({ length: workerCount }, () => run()))
}

// Catalog id on a library-item media relation.
function mediaIdFromRelation(media: LibraryItem['media']): number {
  if (typeof media === 'number') {
    return media
  }

  const { id } = media

  return id
}

// Payload REST path for one catalog row.
function mediaPath(mediaId: number): string {
  return `/api/media/${encodeURIComponent(String(mediaId))}`
}

/**
 * True when `candidate` has a newer trusted snapshot than `current`.
 *
 * A missing, unparseable, or future timestamp loses to any real timestamp.
 *
 * @param candidate - Row being considered
 * @param current - Row already kept for this media id
 * @param now - Clock time in milliseconds
 * @returns Whether `candidate` should replace `current`
 */
function prefersNewerFlatrateProviderRow(
  candidate: FlatrateProviderMediaRow,
  current: FlatrateProviderMediaRow,
  now: number,
): boolean {
  const candidateSyncedAt = validWatchProvidersSyncedAt(candidate.watchProvidersSyncedAt, now)
  const currentSyncedAt = validWatchProvidersSyncedAt(current.watchProvidersSyncedAt, now)

  if (candidateSyncedAt == null) {
    return false
  }

  if (currentSyncedAt == null) {
    return true
  }

  return candidateSyncedAt > currentSyncedAt
}

// Loads the stored catalog row by id so a populated relation cannot refresh a stale snapshot.
async function resolveFlatrateProviderMediaRow(
  clerkUserId: string,
  media: LibraryItem['media'],
): Promise<FlatrateProviderMediaRow> {
  return loadFlatrateProviderMediaRow(clerkUserId, mediaIdFromRelation(media))
}

/**
 * Writes one title's flatrate keys after its provider fetch succeeds.
 *
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param row - Catalog row to update
 * @param flatrateProviderKeys - Sorted `REGION:id` keys, empty when no country has a flatrate offer
 * @param watchProvidersSyncedAt - ISO time the provider payload was checked
 */
async function saveFlatrateProviderKeys(
  clerkUserId: string,
  row: FlatrateProviderMediaRow,
  flatrateProviderKeys: readonly string[],
  watchProvidersSyncedAt: string,
): Promise<void> {
  const { id } = row

  await payloadFetch(mediaPath(id), {
    body: {
      flatrateProviderKeys: [...flatrateProviderKeys],
      watchProvidersSyncedAt,
    },
    clerkUserId,
    method: 'PATCH',
  })
}

/**
 * Fetches and stores one title.
 *
 * The timestamp is written only after the provider payload is in hand.
 *
 * @param client - TMDB client
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param row - Stale catalog row
 */
async function syncFlatrateProviderRow(
  client: TitleWatchProvidersClient,
  clerkUserId: string,
  row: FlatrateProviderMediaRow,
): Promise<void> {
  const providers = await fetchTitleWatchProviders(client, row)
  const flatrateProviderKeys = flatrateProviderKeysFromTitleProviders(providers)

  await saveFlatrateProviderKeys(clerkUserId, row, flatrateProviderKeys, new Date().toISOString())
}

/**
 * Refreshes every stale row and collects the titles that failed.
 *
 * Every title is attempted, so successful titles are saved even when another title in the
 * same batch failed. A failed fetch never receives a timestamp.
 *
 * @param client - TMDB client
 * @param clerkUserId - Clerk user id forwarded to Payload
 * @param rows - Rows already known to be stale
 * @returns The fetch or write errors, empty when every title succeeded
 */
async function syncFlatrateProviderRows(
  client: TitleWatchProvidersClient,
  clerkUserId: string,
  rows: readonly FlatrateProviderMediaRow[],
): Promise<unknown[]> {
  const failures: unknown[] = []

  await mapWithConcurrency(rows, FLATRATE_PROVIDER_FETCH_CONCURRENCY, async (row) => {
    try {
      await syncFlatrateProviderRow(client, clerkUserId, row)
    } catch (error) {
      failures.push(error)
    }
  })

  return failures
}

/**
 * Parsed snapshot time, or `null` when the timestamp cannot be trusted.
 *
 * A missing, unparseable, or future value is untrusted so the title is fetched.
 *
 * @param watchProvidersSyncedAt - ISO timestamp from the media row
 * @param now - Clock time in milliseconds
 * @returns A comparable time in milliseconds, or `null` when the timestamp cannot be trusted
 */
function validWatchProvidersSyncedAt(
  watchProvidersSyncedAt: null | string | undefined,
  now: number,
): null | number {
  if (watchProvidersSyncedAt == null) {
    return null
  }

  const syncedAt = Date.parse(watchProvidersSyncedAt)

  if (Number.isNaN(syncedAt) || syncedAt > now) {
    return null
  }

  return syncedAt
}
