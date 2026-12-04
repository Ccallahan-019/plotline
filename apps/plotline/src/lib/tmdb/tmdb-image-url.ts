import { tmdbMediaUrl } from './tmdb-media-url'

// Tiles render at 64px. w154 covers a 2x display (128px) without fetching a 300px source.
const TMDB_LOGO_WIDTH = 'w154'

export function tmdbLogoUrl(logoPath: string): string {
  return tmdbMediaUrl(logoPath, TMDB_LOGO_WIDTH) ?? ''
}
