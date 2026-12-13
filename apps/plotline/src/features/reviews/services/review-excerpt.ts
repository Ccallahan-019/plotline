/** Card preview length, about three lines. Longer bodies are cut on a word boundary. */
export const REVIEW_EXCERPT_MAX_LENGTH = 240

const EXCERPT_ELLIPSIS = '…'

export type ReviewExcerpt =
  | { status: 'empty' }
  | { status: 'hidden' }
  | { status: 'visible'; text: string }

type ReviewExcerptInput = {
  body: null | string | undefined
  containsSpoilers?: boolean
  maxLength?: number
  revealed?: boolean
}

/**
 * True when trimmed `body` has text.
 *
 * Whitespace-only bodies are not written reviews.
 *
 * @param body - Review prose, which may be missing
 * @returns `true` when the review has a written body
 */
export function hasWrittenBody(body: null | string | undefined): boolean {
  return typeof body === 'string' && body.trim().length > 0
}

/**
 * Clamped preview of a review body.
 *
 * A missing or whitespace-only body is empty. A spoiler stays hidden until
 * `revealed` is set, and the hidden result does not include the prose. A
 * visible excerpt is one line: whitespace runs collapse, then the line is cut
 * to `maxLength` on a word boundary.
 *
 * @param input.body - Review prose
 * @param input.containsSpoilers - When `true`, the excerpt stays hidden until revealed
 * @param input.maxLength - Clamp length, including the ellipsis. Defaults to the card preview length
 * @param input.revealed - When `true`, a spoiler excerpt is shown
 * @returns An empty, hidden, or visible excerpt
 */
export function reviewExcerpt(input: ReviewExcerptInput): ReviewExcerpt {
  const {
    body,
    containsSpoilers = false,
    maxLength = REVIEW_EXCERPT_MAX_LENGTH,
    revealed = false,
  } = input

  if (!hasWrittenBody(body) || typeof body !== 'string') {
    return { status: 'empty' }
  }

  if (containsSpoilers && !revealed) {
    return { status: 'hidden' }
  }

  return {
    status: 'visible',
    text: clampReviewExcerpt(body, maxLength),
  }
}

// One-line preview, cut with an ellipsis when `body` is longer than `maxLength`.
function clampReviewExcerpt(body: string, maxLength: number): string {
  const text = body.trim().replace(/\s+/g, ' ')

  if (text.length <= maxLength) {
    return text
  }

  const budget = maxLength - EXCERPT_ELLIPSIS.length

  if (budget <= 0) {
    return EXCERPT_ELLIPSIS
  }

  const head = text.slice(0, budget)
  const nextCharacter = text.charAt(budget)
  // A budget that already ends on a word stays. Otherwise drop the partial word.
  const endsOnWord = nextCharacter === '' || /\s/u.test(nextCharacter)
  const lastSpace = head.lastIndexOf(' ')
  const cut = (endsOnWord || lastSpace <= 0 ? head : head.slice(0, lastSpace)).trimEnd()

  return `${cut}${EXCERPT_ELLIPSIS}`
}
