// Tiles render at 64px. w154 covers a 2x display (128px) without fetching a 300px source.
const TMDB_LOGO_BASE = 'https://image.tmdb.org/t/p/w154'

export function tmdbLogoUrl(logoPath: string): string {
  return `${TMDB_LOGO_BASE}${logoPath}`
}
