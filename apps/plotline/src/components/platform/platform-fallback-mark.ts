import type { StreamingPlatform } from '@plotline/shared/constants'

/**
 * Short mark for a platform tile that has no logo and no icon.
 *
 * Streaming services share no Lucide glyph. A distinct mark keeps Netflix, Disney+,
 * and the rest from rendering as the same generic icon when TMDB has no logo.
 */
const PLATFORM_FALLBACK_MARKS = {
  amazon: 'PV',
  apple_tv: 'TV+',
  disney_plus: 'D+',
  hulu: 'H',
  max: 'Max',
  netflix: 'N',
  other: '…',
  physical: 'PM',
  theater: 'Th',
} as const satisfies Record<StreamingPlatform, string>

/** Mark drawn inside a platform tile when artwork and a Lucide icon are both missing. */
export function platformFallbackMark(platform: StreamingPlatform): string {
  return PLATFORM_FALLBACK_MARKS[platform]
}
