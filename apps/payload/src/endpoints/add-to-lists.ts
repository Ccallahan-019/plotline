import type { LibraryItem, Media, Watchlist } from '@plotline/payload-types'
import type { Endpoint, PayloadRequest } from 'payload'

import { MAX_ADD_TO_LISTS_MEMBERSHIPS, MAX_ADD_TO_LISTS_TITLES } from '@plotline/shared/constants'

import { withLibraryItemCreateLock } from '../collections/watch-events/utils/withLibraryItemRowLock'
import {
  clearWatchlistSyncSkipFlags,
  SKIP_WATCHLIST_STATS_RECALC,
} from '../collections/watchlists/context'
import { lockWatchlistMemberships } from '../utilities/lockWatchlistMemberships'
import { recalculateWatchlistStatsById } from '../utilities/recalculateWatchlistStatsById'
import { getRelationId, relationIdsMatch } from '../utilities/relations'
import { runInPayloadTransaction } from '../utilities/runInPayloadTransaction'
import { parseId, parseJsonBody, requireProfileContext, requireServiceAuth } from './helpers'
import { resolveMedia, type ResolveMediaBody } from './resolve-media'

type AddToListsRequest = {
  titles: ResolveMediaBody[]
  watchlistIds: number[]
}

type AddToListsResult = {
  alreadyPresent: number
  created: number
  mediaIds: number[]
  watchlistSlugs: string[]
}

type PreparedTitle = {
  libraryItemId: number
  mediaId: number
}

/**
 * Adds many catalog titles to many of the current profile's watchlists.
 *
 * `POST /api/library/add-to-lists` accepts up to 100 titles, each as an existing
 * `mediaId` or the TMDB fields `resolveMedia` already accepts, plus the chosen
 * watchlist ids. Titles times watchlists is capped at 500, since each pair is a
 * membership write. Every watchlist must belong to the profile. One transaction
 * resolves media in catalog-id order, then locks titles in media-id order and
 * finds or creates each library item (`planned` only when creating). Every
 * selected watchlist is locked in id order before membership writes, including
 * a list that already contains a title. Creates skip stats recalculation.
 * After the writes, each watchlist that gained a membership recalculates once.
 * The response counts memberships created versus already present, and includes
 * the watchlist slugs plus the resolved media ids.
 */
export const addToListsEndpoint: Endpoint = {
  handler: async (req: PayloadRequest) => {
    const unauthorized = await requireServiceAuth(req)

    if (unauthorized) {
      return unauthorized
    }

    const profileResult = await requireProfileContext(req)

    if (profileResult instanceof Response) {
      return profileResult
    }

    const body = await parseJsonBody<unknown>(req)

    if (body instanceof Response) {
      return body
    }

    const parsed = parseAddToListsBody(body)

    if (parsed instanceof Response) {
      return parsed
    }

    const { profileId } = profileResult
    const watchlists = await findOwnedWatchlists(req, profileId, parsed.watchlistIds)

    if (watchlists instanceof Response) {
      return watchlists
    }

    req.context ??= {}

    try {
      const result = await runInPayloadTransaction(req, () =>
        addTitlesInTransaction(req, profileId, parsed.titles, watchlists),
      )

      return Response.json(result)
    } catch (error) {
      if (error instanceof AddToListsRejection) {
        return error.response
      }

      throw error
    }
  },
  method: 'post',
  path: '/library/add-to-lists',
}

type ResolveLockRank = {
  id: number
  kind: 0 | 1
  mediaType: string
}

// Stops the transaction and becomes the endpoint response.
class AddToListsRejection extends Error {
  readonly response: Response

  constructor(response: Response) {
    super('Add to lists rejected')
    this.name = 'AddToListsRejection'
    this.response = response
  }
}

/**
 * Resolves titles, locks them in media-id order, then adds each list membership.
 *
 * Library rows are found or created while that title's `(profile, media)` lock
 * is held. Membership writes wait until every selected title is locked. The
 * advisory locks stay until commit, so a concurrent add of one of those titles
 * still sees the new rows. Stats run once per watchlist that received a new
 * membership, after the skip flag from those creates is cleared. Watchlist
 * locks are taken for every selected list before those writes, in id order.
 * Skipping a list that already has the title would lock a higher id first and
 * can deadlock another batch.
 *
 * @param req - Payload request with an open transaction
 * @param profileId - Profile that owns the library rows and watchlists
 * @param titles - Media identities, already checked for shape
 * @param watchlists - Owned watchlists, in id order
 * @returns Created and already-present totals, media ids, and watchlist slugs
 */
async function addTitlesInTransaction(
  req: PayloadRequest,
  profileId: number,
  titles: readonly ResolveMediaBody[],
  watchlists: readonly Watchlist[],
): Promise<AddToListsResult> {
  const prepared = await prepareTitles(req, profileId, titles)

  for (const watchlist of watchlists) {
    await lockWatchlistMemberships(req, watchlist.id)
  }

  const addedAt = new Date().toISOString()
  let alreadyPresent = 0
  let created = 0
  const affectedWatchlistIds = new Set<number>()

  for (const title of prepared) {
    const { libraryItemId } = title

    for (const watchlist of watchlists) {
      const { id: watchlistId } = watchlist
      const existingMembership = await findMembership(req, watchlistId, libraryItemId)

      if (existingMembership) {
        alreadyPresent += 1
        continue
      }

      await req.payload.create({
        collection: 'watchlist-memberships',
        context: {
          [SKIP_WATCHLIST_STATS_RECALC]: true,
        },
        data: {
          addedAt,
          libraryItem: libraryItemId,
          watchlist: watchlistId,
        },
        overrideAccess: true,
        req,
      })
      created += 1
      affectedWatchlistIds.add(watchlistId)
    }
  }

  await recalculateAffectedWatchlists(req, affectedWatchlistIds)

  return {
    alreadyPresent,
    created,
    mediaIds: prepared.map((title) => title.mediaId),
    watchlistSlugs: watchlists.map((watchlist) => watchlist.slug),
  }
}

// Unranked titles sort first. Ranked titles sort by kind, media type, then id.
function compareResolveLockRank(left: ResolveMediaBody, right: ResolveMediaBody): number {
  const leftRank = resolveLockRank(left)
  const rightRank = resolveLockRank(right)

  if (leftRank == null || rightRank == null) {
    if (leftRank == null && rightRank == null) {
      return 0
    }

    return leftRank == null ? -1 : 1
  }

  if (leftRank.kind !== rightRank.kind) {
    return leftRank.kind - rightRank.kind
  }

  if (leftRank.mediaType !== rightRank.mediaType) {
    return leftRank.mediaType < rightRank.mediaType ? -1 : 1
  }

  return leftRank.id - rightRank.id
}

/**
 * Loads one membership for a library item on a watchlist.
 *
 * @param req - Payload request whose transaction the read joins
 * @param watchlistId - Watchlist to check
 * @param libraryItemId - Library item to check
 * @returns The membership, or `undefined` when the title is not on that list
 */
async function findMembership(
  req: PayloadRequest,
  watchlistId: number,
  libraryItemId: number,
): Promise<{ id: number } | undefined> {
  const existingMembership = await req.payload.find({
    collection: 'watchlist-memberships',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      and: [{ libraryItem: { equals: libraryItemId } }, { watchlist: { equals: watchlistId } }],
    },
  })

  return existingMembership.docs[0]
}

/**
 * Finds the profile's library item for this media, or creates it as planned.
 *
 * An existing row keeps its status. The created row matches add-to-list's
 * default: manual source, and movie progress starts unwatched.
 *
 * @param req - Payload request whose transaction the read and write join
 * @param profileId - Profile that owns the library item
 * @param media - Catalog row to attach
 * @returns The existing or new library item
 */
async function findOrCreatePlannedLibraryItem(
  req: PayloadRequest,
  profileId: number,
  media: Media,
): Promise<LibraryItem> {
  const { id: mediaId, mediaType } = media
  const existingLibraryItems = await req.payload.find({
    collection: 'library-items',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      and: [{ media: { equals: mediaId } }, { profile: { equals: profileId } }],
    },
  })
  const libraryItem = existingLibraryItems.docs[0]

  if (libraryItem) {
    return libraryItem
  }

  return req.payload.create({
    collection: 'library-items',
    data: {
      media: mediaId,
      profile: profileId,
      progress: {
        type: mediaType,
        watched: mediaType === 'movie' ? false : undefined,
      },
      source: 'manual',
      status: 'planned',
    },
    overrideAccess: true,
    req,
  })
}

/**
 * Loads the requested watchlists when every one belongs to the profile.
 *
 * A missing id and another profile's list both return the same not-found
 * response. The result follows watchlist id order.
 *
 * @param req - Payload request
 * @param profileId - Profile that must own every list
 * @param watchlistIds - Unique watchlist ids, in ascending order
 * @returns Those watchlists, or a 404 response
 */
async function findOwnedWatchlists(
  req: PayloadRequest,
  profileId: number,
  watchlistIds: readonly number[],
): Promise<Response | Watchlist[]> {
  const result = await req.payload.find({
    collection: 'watchlists',
    depth: 0,
    limit: 0,
    overrideAccess: true,
    pagination: false,
    where: {
      and: [{ id: { in: [...watchlistIds] } }, { owner: { equals: profileId } }],
    },
  })
  const ownedById = new Map<number, Watchlist>()

  for (const watchlist of result.docs) {
    if (!relationIdsMatch(getRelationId(watchlist.owner), profileId)) {
      continue
    }

    ownedById.set(watchlist.id, watchlist)
  }

  const watchlists: Watchlist[] = []

  for (const watchlistId of watchlistIds) {
    const watchlist = ownedById.get(watchlistId)

    if (!watchlist) {
      return Response.json({ error: 'Watchlist not found' }, { status: 404 })
    }

    watchlists.push(watchlist)
  }

  return watchlists
}

// Catalog identity that can be resolved once. Invalid titles stay so `resolveMedia` can reject them.
function mediaIdentityKey(title: ResolveMediaBody): null | string {
  if (title.mediaId != null && title.tmdbId != null) {
    return null
  }

  if (title.mediaId != null) {
    const mediaId = parsePositiveInteger(title.mediaId)

    return mediaId == null ? null : `media:${mediaId}`
  }

  if (title.tmdbId != null && title.mediaType != null) {
    return `tmdb:${title.mediaType}:${String(title.tmdbId)}`
  }

  return null
}

// One row per media id, lowest id first, so advisory locks are taken in a stable order.
function mediaInIdOrder(media: readonly Media[]): Media[] {
  const byId = new Map<number, Media>()

  for (const item of media) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item)
    }
  }

  return [...byId.values()].sort((left, right) => left.id - right.id)
}

/**
 * Checks the batch body.
 *
 * Titles are capped at 100. Watchlist ids must be positive integers. Duplicates
 * are removed and the rest are sorted so later locks run in one order. Titles
 * multiplied by unique watchlists cannot exceed the membership cap.
 *
 * @param body - Parsed JSON body
 * @returns The titles and watchlist ids, or a 400 response
 */
function parseAddToListsBody(body: unknown): AddToListsRequest | Response {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return Response.json({ error: 'Request body must be an object' }, { status: 400 })
  }

  const { titles, watchlistIds } = body as {
    titles?: unknown
    watchlistIds?: unknown
  }

  if (!Array.isArray(titles)) {
    return Response.json({ error: 'titles must be an array' }, { status: 400 })
  }

  if (titles.length === 0) {
    return Response.json({ error: 'At least one title is required' }, { status: 400 })
  }

  if (titles.length > MAX_ADD_TO_LISTS_TITLES) {
    return Response.json(
      { error: `At most ${MAX_ADD_TO_LISTS_TITLES} titles can be added at once` },
      { status: 400 },
    )
  }

  if (titles.some((title) => typeof title !== 'object' || title === null || Array.isArray(title))) {
    return Response.json({ error: 'Each title must be an object' }, { status: 400 })
  }

  const ids = parseWatchlistIds(watchlistIds)

  if (ids instanceof Response) {
    return ids
  }

  if (titles.length * ids.length > MAX_ADD_TO_LISTS_MEMBERSHIPS) {
    return Response.json(
      {
        error: `At most ${MAX_ADD_TO_LISTS_MEMBERSHIPS} title and watchlist pairs can be added at once`,
      },
      { status: 400 },
    )
  }

  return {
    titles: titles as ResolveMediaBody[],
    watchlistIds: ids,
  }
}

// A positive integer id, or `null` when the value is missing, fractional, or below 1.
function parsePositiveInteger(value: unknown): null | number {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return null
  }

  const parsed = parseId(value)

  if (parsed === null || !Number.isInteger(parsed) || parsed < 1) {
    return null
  }

  return parsed
}

// Unique watchlist ids in ascending order, or a 400 response.
function parseWatchlistIds(value: unknown): number[] | Response {
  if (!Array.isArray(value) || value.length === 0) {
    return Response.json({ error: 'At least one watchlist is required' }, { status: 400 })
  }

  const ids = new Set<number>()

  for (const watchlistId of value) {
    const parsed = parsePositiveInteger(watchlistId)

    if (parsed === null) {
      return Response.json({ error: 'watchlistIds must be valid numbers' }, { status: 400 })
    }

    ids.add(parsed)
  }

  return [...ids].sort((left, right) => left - right)
}

/**
 * Resolves each distinct title, then finds or creates its library item under the media lock.
 *
 * The same catalog row is resolved once, in catalog-id order rather than
 * request order. Each TMDB upsert locks its identity until commit, so the fixed
 * order keeps two batches from deadlocking. Library locks then run from the lowest media
 * id to the highest and are still held when this returns, because they last
 * until commit.
 *
 * @param req - Payload request with an open transaction
 * @param profileId - Profile that owns the library items
 * @param titles - Requested titles, including duplicates
 * @returns Library item ids in media-id order
 */
async function prepareTitles(
  req: PayloadRequest,
  profileId: number,
  titles: readonly ResolveMediaBody[],
): Promise<PreparedTitle[]> {
  const resolved: Media[] = []

  for (const title of titlesInResolveOrder(titles)) {
    const media = await resolveMedia(req, title)

    if (media instanceof Response) {
      throw new AddToListsRejection(media)
    }

    resolved.push(media)
  }

  const prepared: PreparedTitle[] = []

  for (const media of mediaInIdOrder(resolved)) {
    const libraryItem = await withLibraryItemCreateLock(req, profileId, media.id, () =>
      findOrCreatePlannedLibraryItem(req, profileId, media),
    )

    prepared.push({
      libraryItemId: libraryItem.id,
      mediaId: media.id,
    })
  }

  return prepared
}

/**
 * Recalculates each watchlist that gained a membership, once.
 *
 * Membership creates leave the stats skip flag on the request. The stats write
 * sets that flag again, so it is cleared before every list.
 *
 * @param req - Payload request whose transaction the recalculation joins
 * @param watchlistIds - Watchlists that received a new membership
 */
async function recalculateAffectedWatchlists(
  req: PayloadRequest,
  watchlistIds: ReadonlySet<number>,
): Promise<void> {
  const orderedIds = [...watchlistIds].sort((left, right) => left - right)

  clearWatchlistSyncSkipFlags(req.context)

  for (const watchlistId of orderedIds) {
    clearWatchlistSyncSkipFlags(req.context)
    await recalculateWatchlistStatsById(req.payload, watchlistId, req)
  }
}

// Catalog upsert order. Media ids come first, then TMDB ids within a media type.
// A title with no usable id stays unranked so validation runs before any row lock.
function resolveLockRank(title: ResolveMediaBody): null | ResolveLockRank {
  if (title.mediaId != null && title.tmdbId != null) {
    return null
  }

  if (title.mediaId != null) {
    const mediaId = parsePositiveInteger(title.mediaId)

    return mediaId == null ? null : { id: mediaId, kind: 0, mediaType: '' }
  }

  if (title.tmdbId != null && title.mediaType != null) {
    const tmdbId = parsePositiveInteger(title.tmdbId)

    return tmdbId == null ? null : { id: tmdbId, kind: 1, mediaType: title.mediaType }
  }

  return null
}

// Unique titles in the order their catalog rows may be locked.
function titlesInResolveOrder(titles: readonly ResolveMediaBody[]): ResolveMediaBody[] {
  return uniqueTitles(titles).sort((left, right) => compareResolveLockRank(left, right))
}

// Drops a repeated catalog identity. Titles that cannot be keyed are kept for `resolveMedia` to reject.
function uniqueTitles(titles: readonly ResolveMediaBody[]): ResolveMediaBody[] {
  const seen = new Set<string>()
  const unique: ResolveMediaBody[] = []

  for (const title of titles) {
    const key = mediaIdentityKey(title)

    if (key != null) {
      if (seen.has(key)) {
        continue
      }

      seen.add(key)
    }

    unique.push(title)
  }

  return unique
}
