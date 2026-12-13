/**
 * Domain enums mirrored in Payload collection configs.
 * Import from here in both apps to keep select options in sync.
 */

export const MEDIA_STATUSES = ['planned', 'watching', 'completed', 'dropped', 'on_hold'] as const

export type MediaStatus = (typeof MEDIA_STATUSES)[number]

/** Narrows an unknown value to one of the library `MEDIA_STATUSES`. */
export function isMediaStatus(value: unknown): value is MediaStatus {
  return MEDIA_STATUSES.some((status) => status === value)
}

export const MEDIA_TYPES = ['movie', 'tv'] as const

export type MediaType = (typeof MEDIA_TYPES)[number]

export const WATCH_EVENT_TYPES = [
  'started',
  'progress',
  'completed',
  'rewatched',
  'dropped',
  'on_hold',
] as const

export type WatchEventType = (typeof WATCH_EVENT_TYPES)[number]

export const VISIBILITIES = ['private', 'friends', 'public', 'unlisted'] as const

export type Visibility = (typeof VISIBILITIES)[number]

/** Titles one add-to-lists request accepts. Larger batches are rejected before any write. */
export const MAX_ADD_TO_LISTS_TITLES = 100

/** Titles times watchlists one add-to-lists request accepts. Each pair is one membership write. */
export const MAX_ADD_TO_LISTS_MEMBERSHIPS = 500

export const WATCHLIST_DESCRIPTION_MAX_LENGTH = 500

export const WATCHLIST_NAME_MAX_LENGTH = 120

/** Narrows an unknown value to one of `VISIBILITIES`. */
export function isVisibility(value: unknown): value is Visibility {
  return VISIBILITIES.some((visibility) => visibility === value)
}

export const MEDIA_RELEASE_STATUSES = [
  'released',
  'upcoming',
  'cancelled',
  'in_production',
] as const

export type MediaReleaseStatus = (typeof MEDIA_RELEASE_STATUSES)[number]
