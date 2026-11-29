import type { SearchMediaType } from '@/features/search/types'

export type CertificationBounds = {
  certificationMax?: string
  certificationMin?: string
}

export type MovieCertification = {
  certification: string
  order: number
}

// Some countries' codes contain spaces or slashes, such as `Restricted Screening`.
const CERTIFICATION_TOKEN = /^[A-Za-z0-9][A-Za-z0-9 +/-]{0,31}$/
const UNRATED_CERTIFICATION = 'NR'
const EMPTY_CERTIFICATIONS: MovieCertification[] = []

/** Select value for an unset content-rating bound. */
export const CERTIFICATION_SELECT_ANY = '__any__'

export type MovieCertificationQueryState = {
  certifications: MovieCertification[]
  isListReady: boolean
  region: string | undefined
  shouldRefreshWatchRegion: boolean
}

/**
 * Badge text for the active content-rating bounds.
 *
 * @param bounds - Selected minimum and maximum
 * @returns `PG-13`, `Up to PG-13`, `R and above`, or `PG–R`, and `null` when neither bound is set
 */
export function certificationBadgeLabel(bounds: CertificationBounds): null | string {
  const { certificationMax, certificationMin } = bounds

  if (certificationMin !== undefined && certificationMin === certificationMax) {
    return certificationMin
  }

  if (certificationMin !== undefined && certificationMax === undefined) {
    return `${certificationMin} and above`
  }

  if (certificationMax !== undefined && certificationMin === undefined) {
    return `Up to ${certificationMax}`
  }

  if (certificationMin !== undefined && certificationMax !== undefined) {
    return `${certificationMin}–${certificationMax}`
  }

  return null
}

/**
 * Label and value for one content-rating bound select.
 * A code that is still in the draft stays visible, including when it is not in the loaded list.
 *
 * @param value - Draft minimum or maximum, or `undefined` when the bound is unset
 * @returns The trigger label and the select value
 */
export function certificationBoundSelectChoice(value: string | undefined): {
  label: string
  value: string
} {
  if (value === undefined) {
    return { label: 'Any', value: CERTIFICATION_SELECT_ANY }
  }

  return { label: value, value }
}

/**
 * Checks that a minimum certification is at or below the maximum in TMDB's country order.
 * Comparison uses `order`, not the code text, because `NC-17` sorts before `PG` alphabetically.
 *
 * @param bounds - Selected minimum and maximum
 * @param certifications - Ratings offered for the viewer's country
 * @returns An error message, or `null` when the bounds can be applied
 */
export function certificationBoundsError(
  bounds: CertificationBounds,
  certifications: readonly MovieCertification[],
): null | string {
  const { certificationMax, certificationMin } = bounds

  if (certificationMin === undefined && certificationMax === undefined) {
    return null
  }

  const minOrder = orderForCertification(certifications, certificationMin)
  const maxOrder = orderForCertification(certifications, certificationMax)

  if (
    (certificationMin !== undefined && minOrder === undefined) ||
    (certificationMax !== undefined && maxOrder === undefined)
  ) {
    return 'Choose a content rating from the list.'
  }

  if (minOrder !== undefined && maxOrder !== undefined && minOrder > maxOrder) {
    return 'Minimum content rating must be less than or equal to maximum.'
  }

  return null
}

/**
 * Discover params for a movie content-rating bound.
 * Equal bounds use an exact `certification` match. A single bound or a span uses `certification.gte`
 * and `certification.lte`. TV discover has no certification params, so those requests stay unfiltered.
 *
 * @param mediaType - Movie or TV
 * @param bounds - Selected minimum and maximum, already parsed
 * @param country - Viewer's region, sent as `certification_country`
 * @returns Params to merge into a discover query, or an empty object when the filter is inactive
 */
export function certificationDiscoverParams(
  mediaType: SearchMediaType,
  bounds: CertificationBounds,
  country: string,
): Record<string, string> {
  if (mediaType !== 'movie') {
    return {}
  }

  const { certificationMax, certificationMin } = bounds

  if (certificationMin === undefined && certificationMax === undefined) {
    return {}
  }

  if (certificationMin !== undefined && certificationMin === certificationMax) {
    return {
      certification: certificationMin,
      certification_country: country,
    }
  }

  const params: Record<string, string> = {
    certification_country: country,
  }

  if (certificationMin !== undefined) {
    params['certification.gte'] = certificationMin
  }

  if (certificationMax !== undefined) {
    params['certification.lte'] = certificationMax
  }

  return params
}

/**
 * Validation message for a content-rating selection.
 * An empty list cannot check the bounds, so any selection is rejected until ratings load.
 *
 * @param bounds - Selected minimum and maximum
 * @param certifications - Ratings offered for the viewer's country
 * @returns An error message, or `null` when the bounds can be applied
 */
export function certificationFilterError(
  bounds: CertificationBounds,
  certifications: readonly MovieCertification[],
): null | string {
  const { certificationMax, certificationMin } = bounds

  if (certificationMin === undefined && certificationMax === undefined) {
    return null
  }

  if (certifications.length === 0) {
    return 'Content ratings are not available for your region.'
  }

  return certificationBoundsError(bounds, certifications)
}

/**
 * Drops content-rating bounds discover must not send yet.
 *
 * While the movie certification list is still loading, the filter control and its badge are
 * hidden. Leaving the bounds on the request would keep filtering with no way to remove them.
 * A settled list also drops a selection it does not contain.
 *
 * @param filters - Applied browse filters
 * @param certifications - Ratings for the current region
 * @param isListReady - Whether the movie certification query has a list for this view
 * @returns The same filters when the bounds can be sent, otherwise a copy without them
 */
export function discoverFiltersForCertificationList<T extends CertificationBounds>(
  filters: T,
  certifications: readonly MovieCertification[],
  isListReady: boolean,
): T {
  const bounds = readyCertificationBounds(filters, certifications, isListReady)

  if (
    bounds.certificationMax === filters.certificationMax &&
    bounds.certificationMin === filters.certificationMin
  ) {
    return filters
  }

  const next: T = { ...filters }

  if (bounds.certificationMax === undefined) {
    delete next.certificationMax
  } else {
    next.certificationMax = bounds.certificationMax
  }

  if (bounds.certificationMin === undefined) {
    delete next.certificationMin
  } else {
    next.certificationMin = bounds.certificationMin
  }

  return next
}

/**
 * Chooses the certification list a search view can show for the watch-provider region.
 *
 * No response yet means the list is not ready, so discover must omit rating bounds.
 * A response whose region disagrees with watch providers is still shown: that response is the
 * profile region discover will use, and the caller should refresh providers.
 *
 * @param data - Latest certification response, if the query has one
 * @param watchRegion - Region from watch providers, or `undefined` while that query has no data
 * @returns The list to render, whether discover may send bounds, and whether providers are stale
 */
export function movieCertificationQueryState(
  data: { certifications: MovieCertification[]; region: string } | undefined,
  watchRegion: string | undefined,
): MovieCertificationQueryState {
  if (!data) {
    return {
      certifications: EMPTY_CERTIFICATIONS,
      isListReady: false,
      region: undefined,
      shouldRefreshWatchRegion: false,
    }
  }

  return {
    certifications: data.certifications,
    isListReady: true,
    region: data.region,
    shouldRefreshWatchRegion: watchRegion !== undefined && data.region !== watchRegion,
  }
}

/**
 * Movie certifications for one country, lowest age order first.
 * `NR` is omitted because TMDB sorts it below every real rating, so a maximum of PG would include it.
 *
 * @param certificationsByCountry - TMDB `/certification/movie/list` map
 * @param region - ISO 3166-1 country code, matched case-insensitively
 * @returns Selectable certifications for that country, or an empty list when the country is absent
 */
export function movieCertificationsForRegion(
  certificationsByCountry: Readonly<Record<string, readonly MovieCertification[]>>,
  region: string,
): MovieCertification[] {
  const countryKey = Object.keys(certificationsByCountry).find(
    (key) => key.toUpperCase() === region.trim().toUpperCase(),
  )
  const entries = countryKey ? certificationsByCountry[countryKey] : undefined

  if (!entries) {
    return []
  }

  const byCode = new Map<string, MovieCertification>()

  for (const entry of entries) {
    const certification = parseCertificationToken(entry.certification)

    if (!certification) {
      continue
    }

    const existing = byCode.get(certification)

    if (!existing || entry.order < existing.order) {
      byCode.set(certification, { certification, order: entry.order })
    }
  }

  return [...byCode.values()].sort(
    (left, right) =>
      left.order - right.order || left.certification.localeCompare(right.certification),
  )
}

/**
 * Accepts one movie certification code.
 * Blank values, `NR`, and anything that is not a short rating token are dropped. A token may
 * contain spaces and slashes, because some countries' codes do.
 *
 * @param value - Raw query or list value
 * @returns The trimmed code, or `undefined` when it cannot be sent to discover
 */
export function parseCertificationToken(value: null | string): string | undefined {
  const trimmed = value?.trim()

  if (!trimmed || trimmed.toUpperCase() === UNRATED_CERTIFICATION) {
    return undefined
  }

  if (!CERTIFICATION_TOKEN.test(trimmed)) {
    return undefined
  }

  return trimmed
}

/**
 * Keeps the previous certification response when the query key moves to the same region.
 * A different region must not reuse the old country's ratings as placeholder data.
 *
 * @param previousData - Data from the query key that just changed
 * @param watchRegion - Region the new query key is for. `undefined` is the first-load key
 * @returns The previous response to show, or `undefined` when it belongs to another country
 */
export function placeholderMovieCertifications<T extends { region: string }>(
  previousData: T | undefined,
  watchRegion: string | undefined,
): T | undefined {
  if (!previousData) {
    return undefined
  }

  if (watchRegion !== undefined && previousData.region !== watchRegion) {
    return undefined
  }

  return previousData
}

/**
 * Whether content-rating bounds should be removed.
 *
 * The control and its badge hide when no ratings are available. While the list is held
 * (still loading, failed, or not for this media type) it says nothing about the bounds, so
 * they stay. A settled empty list drops them. A settled list drops a code that is not one
 * of its ratings.
 *
 * @param bounds - Applied or draft minimum and maximum
 * @param certifications - Ratings offered for the current view
 * @param holdBounds - Whether the list is not a settled answer yet, so existing bounds stay
 * @returns `true` when the content-rating filter should be removed
 */
export function shouldClearCertificationBounds(
  bounds: CertificationBounds,
  certifications: readonly MovieCertification[],
  holdBounds: boolean,
): boolean {
  const { certificationMax, certificationMin } = bounds

  if (certificationMin === undefined && certificationMax === undefined) {
    return false
  }

  if (holdBounds) {
    return false
  }

  if (certifications.length === 0) {
    return true
  }

  if (
    certificationMin !== undefined &&
    orderForCertification(certifications, certificationMin) === undefined
  ) {
    return true
  }

  if (
    certificationMax !== undefined &&
    orderForCertification(certifications, certificationMax) === undefined
  ) {
    return true
  }

  return false
}

// TMDB sort position for a code, or `undefined` when that code is not in the country list.
function orderForCertification(
  certifications: readonly MovieCertification[],
  certification: string | undefined,
): number | undefined {
  if (certification === undefined) {
    return undefined
  }

  return certifications.find((item) => item.certification === certification)?.order
}

// Bounds discover can send. An unready list sends none. A ready list sends only codes it contains.
function readyCertificationBounds(
  bounds: CertificationBounds,
  certifications: readonly MovieCertification[],
  isListReady: boolean,
): CertificationBounds {
  if (!isListReady || shouldClearCertificationBounds(bounds, certifications, false)) {
    return {}
  }

  return bounds
}
