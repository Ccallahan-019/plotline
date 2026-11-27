import type { StreamingPlatform } from '@plotline/shared/constants'

import { getStreamingPlatformMeta } from '@plotline/shared/constants'

export type PlatformLogoPhase = 'error' | 'loading' | 'ready'

/**
 * Whether a platform tile renders the bordered glyph frame.
 *
 * @param platform - Platform the tile represents
 * @param isPending - True while provider logos are still loading
 * @param logoPath - TMDB logo path for this platform, or null when it has none
 * @param phase - `error` after the logo image fails; `loading` or `ready` otherwise
 * @returns True when the tile has no logo to show, including a failed image
 */
export function showsPlatformGlyph(
  platform: StreamingPlatform,
  isPending: boolean,
  logoPath: null | string,
  phase: PlatformLogoPhase,
): boolean {
  if (phase === 'error') return true

  if (isPending) {
    const { tmdbProviderId } = getStreamingPlatformMeta(platform)

    return tmdbProviderId == null
  }

  return logoPath == null
}
