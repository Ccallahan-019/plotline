import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

// Largest backdrop TMDB serves short of original. The reveal crops 16:9 into a 2:3 poster,
// so w300 (~169px tall) is scaled up and looks soft.
const POSTER_REVEAL_BACKDROP_WIDTH = 'w1280'
const POSTER_REVEAL_CONTROL_SELECTOR =
  'a, button, input, select, textarea, [role="button"], [role="checkbox"], [role="link"]'
const POSTER_REVEAL_EASE = 'easeOut'
const POSTER_REVEAL_HOVER_QUERY = '(hover: hover)'
const POSTER_REVEAL_SECONDS = 0.3
// The still fades immediately. The synopsis starts a moment later.
const POSTER_REVEAL_SYNOPSIS_DELAY_SECONDS = 0.075

type PosterRevealMotion = {
  fade: PosterRevealTransition
  rise: PosterRevealTransition
}

type PosterRevealTransition = {
  delay?: number
  duration: number
  ease?: typeof POSTER_REVEAL_EASE
}

/**
 * True when the event target is a button, link, checkbox, or other control inside the poster header.
 *
 * The header element itself is not a control, so a tap on the still can toggle the reveal.
 * A checkbox on the still keeps its own toggle.
 *
 * @param header - Poster header element
 * @param target - Event target from the tap
 * @returns Whether the tap landed on a control inside `header`
 */
export function isPosterRevealControlTarget(
  header: HTMLElement,
  target: EventTarget | null,
): boolean {
  if (!(target instanceof Element) || !header.contains(target)) {
    return false
  }

  const control = target.closest(POSTER_REVEAL_CONTROL_SELECTOR)

  return control != null && control !== header
}

/**
 * Whether the poster reveal should be visible.
 *
 * Hover, keyboard focus, and a coarse-pointer tap each open it on their own.
 *
 * @param input.isFocusWithin - Focus is inside the card
 * @param input.isHovered - The pointer is over the poster on a device that can hover
 * @param input.isToggled - A tap has opened the reveal on a device that cannot hover
 * @returns Whether the backdrop and synopsis should show
 */
export function isPosterRevealOpen(input: {
  isFocusWithin: boolean
  isHovered: boolean
  isToggled: boolean
}): boolean {
  const { isFocusWithin, isHovered, isToggled } = input

  return isFocusWithin || isHovered || isToggled
}

/**
 * Backdrop URL for the poster reveal.
 *
 * A blank path is treated as missing.
 *
 * @param backdropPath - TMDB backdrop path, or empty when the title has no still
 * @returns An absolute image URL, or `null` when `backdropPath` is missing
 */
export function posterRevealBackdropUrl(backdropPath: null | string | undefined): null | string {
  const path = backdropPath?.trim()

  if (!path) {
    return null
  }

  return tmdbMediaUrl(path, POSTER_REVEAL_BACKDROP_WIDTH)
}

/**
 * True when the primary pointer can hover.
 *
 * Touch-primary devices report `(hover: none)` and toggle the reveal on tap instead.
 *
 * @param matches - Returns whether a media query matches. Pass `matchMedia(query).matches`
 * @returns Whether `(hover: hover)` currently matches
 */
export function posterRevealCanHover(matches: (query: string) => boolean): boolean {
  return matches(POSTER_REVEAL_HOVER_QUERY)
}

/**
 * Fade and rise for the poster reveal.
 *
 * Motion runs only after the preference is known and reduced motion is off.
 * An unknown preference snaps, so the first paint does not animate for someone
 * who has asked for reduced motion.
 *
 * @param isRevealed - Whether the synopsis is showing, which delays the rise
 * @param reduceMotion - `useReducedMotion()` value; `null` until the media query resolves
 * @returns Instant transitions, or the timed fade and rise
 */
export function posterRevealMotion(
  isRevealed: boolean,
  reduceMotion: boolean | null,
): PosterRevealMotion {
  if (reduceMotion !== false) {
    return {
      fade: { duration: 0 },
      rise: { duration: 0 },
    }
  }

  return {
    fade: { duration: POSTER_REVEAL_SECONDS, ease: POSTER_REVEAL_EASE },
    rise: {
      delay: isRevealed ? POSTER_REVEAL_SYNOPSIS_DELAY_SECONDS : 0,
      duration: POSTER_REVEAL_SECONDS,
      ease: POSTER_REVEAL_EASE,
    },
  }
}

/**
 * Synopsis drawn over the revealed poster.
 *
 * @param overview - TMDB overview, or empty when the title has none
 * @returns Trimmed text, or `null` when the overview is missing or blank
 */
export function posterRevealSynopsis(overview: null | string | undefined): null | string {
  const synopsis = overview?.trim()

  return synopsis ? synopsis : null
}

/**
 * True when a tap on the poster should toggle the reveal.
 *
 * Devices that can hover keep using mouse enter and leave. Controls inside the
 * header keep their own action.
 *
 * @param input.canHover - Whether the primary pointer can hover
 * @param input.targetIsInteractive - Tap landed on a button, link, or other control
 * @param input.targetIsWithinHeader - Tap landed inside the poster header
 * @returns Whether the reveal should toggle
 */
export function shouldTogglePosterReveal(input: {
  canHover: boolean
  targetIsInteractive: boolean
  targetIsWithinHeader: boolean
}): boolean {
  const { canHover, targetIsInteractive, targetIsWithinHeader } = input

  return !canHover && targetIsWithinHeader && !targetIsInteractive
}
