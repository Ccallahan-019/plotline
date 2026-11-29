import type { Watchlist } from '@plotline/payload-types'
import type { ChallengeGoalType, TvCountRule } from '@plotline/shared/constants'
import type {
  ChallengeMetaLabel,
  ChallengePaceBadge,
  ChallengePaceInput,
  ChallengePaceTone,
} from '@plotline/shared/watchlist-stats'

import {
  formatChallengePace,
  formatChallengeProgress,
  getChallengeMetaLabels,
  isRuntimeChallengeGoal,
} from '@plotline/shared/watchlist-stats'

export type ChallengeDetailView = {
  meta: ChallengeMetaLabel[]
  /** Titles added to a completed list-size challenge. Zero unless the challenge is latched. */
  newTitlesSinceCompletion: number
  paceLabel: string
  paceRates: ChallengePaceRateLabel[]
  paceTone: ChallengePaceTone
  percentComplete: number
  progressCompleted: string
  progressGoal: string
  progressLabel: string
  /** Added titles that are not watched yet. Zero unless the challenge is latched. */
  unfinishedTitlesSinceCompletion: number
}

export type ChallengePaceChoice<Value extends string> = {
  label: string
  value: Value
}

export type ChallengePaceDisplay = {
  measure: ChallengePaceMeasure
  period: ChallengePacePeriod
}

export type ChallengePaceMeasure = 'count' | 'runtime'

export type ChallengePacePeriod = 'day' | 'week'

export type ChallengePaceRateLabel = {
  label: 'Original pace' | 'Required pace'
  value: string
}

export type ChallengePaceSelection = {
  display: ChallengePaceDisplay
  watchlistId: number
}

const PACE_MEASURES: Record<ChallengeGoalType, readonly ChallengePaceMeasure[]> = {
  count: ['count'],
  list_size: ['count', 'runtime'],
  runtime_minutes: ['runtime'],
}

const PACE_PERIOD_DAYS: Record<ChallengePacePeriod, number> = {
  day: 1,
  week: 7,
}

export const CHALLENGE_PACE_PERIOD_OPTIONS: readonly ChallengePaceChoice<ChallengePacePeriod>[] = [
  { label: 'Day', value: 'day' },
  { label: 'Week', value: 'week' },
]

type ChallengePaceSource = {
  challenge?: null | Watchlist['challenge']
  statsCache?: null | Watchlist['statsCache']
}

type PaceUnit = 'films' | 'hrs' | 'titles'

/**
 * Unit toggle for the original and required pace rows.
 *
 * Count and runtime goals have one measure, so the card hides this toggle.
 * A list goal offers titles (or films, when the list is movies only) and hours, but only
 * while the cache holds a runtime total for the list. Without one, hours has nothing to
 * show, so the list goal has the single titles measure and the toggle hides too.
 *
 * @param goalType - Challenge goal. A missing type is treated as count
 * @param tvCountRule - Movies-only lists label the count measure as films
 * @param hasRuntimeTotal - Whether the list's runtime total is cached. See `hasListRuntimeTotal`
 * @returns The measures this goal can show, in toggle order
 */
export function challengePaceMeasureOptions(
  goalType: ChallengeGoalType | null | undefined,
  tvCountRule: null | TvCountRule | undefined,
  hasRuntimeTotal = true,
): ChallengePaceChoice<ChallengePaceMeasure>[] {
  return paceMeasures(goalType, hasRuntimeTotal).map((measure) => ({
    label: paceMeasureLabel(measure, tvCountRule),
    value: measure,
  }))
}

/**
 * Daily rate still needed to finish the challenge by its due date.
 *
 * Runtime goals show hours. Count and list-size goals show films or titles. A missing rate is an em dash.
 *
 * @param watchlist - Challenge settings plus cached pacing
 * @returns Copy such as `~ 1.5 titles / day`
 */
export function formatRequiredChallengePace(watchlist: ChallengePaceSource): string {
  return formatPace(watchlist.statsCache?.requiredPerDay, getPaceUnit(watchlist), 'day')
}

/**
 * Progress hero for a challenge detail page.
 *
 * Copy uses the detail variant (`31 / 52 titles`, or hours). Pace and the bar
 * come from `statsCache`. A missing cache stays "Not started" with an empty bar
 * so a new challenge is not marked complete. The hero stays in the goal's own unit.
 * Pace rows and the badge use `display` when that measure is allowed for the goal,
 * and otherwise the goal's own measure. A list shown in hours judges ahead or behind
 * from runtime per day, so the badge matches those rows. The period defaults to a day.
 * `paceTone` is `ahead` when the selected rate is faster than required, and
 * `destructive` when that rate is behind or the challenge is overdue.
 *
 * @param watchlist - Challenge settings and stats on the watchlist document
 * @param display - Measure and period for the original and required pace rows
 * @returns Labels, tone, percent, meta rows, and pace rates for the progress card
 */
export function getChallengeDetailView(
  watchlist: Pick<Watchlist, 'challenge' | 'statsCache'>,
  display?: ChallengePaceDisplay,
): ChallengeDetailView {
  const { challenge, statsCache: stats } = watchlist
  const paceDisplay = resolveChallengePaceDisplay(
    challenge?.goalType,
    display,
    hasListRuntimeTotal(stats),
  )
  const pace = paceBadge(watchlist, paceDisplay)
  const progressLabel = formatChallengeProgress({
    completed: stats?.completed ?? 0,
    goalCount: challenge?.goalCount,
    goalRuntimeMinutes: challenge?.goalRuntimeMinutes,
    goalType: challenge?.goalType,
    totalEligible: stats?.totalEligible ?? 0,
    tvCountRule: challenge?.tvCountRule,
    variant: 'detail',
  })
  const progress = splitDetailProgressLabel(progressLabel)

  return {
    meta: getChallengeMetaLabels(challenge ?? {}),
    newTitlesSinceCompletion: stats?.newTitlesSinceCompletion ?? 0,
    paceLabel: pace.label,
    paceRates: getChallengePaceRates(watchlist, paceDisplay),
    paceTone: pace.tone,
    percentComplete: stats?.percentComplete ?? 0,
    progressCompleted: progress.completed,
    progressGoal: progress.goal,
    progressLabel,
    unfinishedTitlesSinceCompletion: stats?.unfinishedTitlesSinceCompletion ?? 0,
  }
}

/**
 * Whether the cache holds a runtime total for a list-size challenge.
 *
 * The total is stored only when every counted title has a length, and lists calculated
 * before the field existed lack it until they are recalculated. Hours pace needs it.
 *
 * @param statsCache - Cached stats on the watchlist document
 * @returns `true` when `eligibleRuntimeMinutes` is a finite number
 */
export function hasListRuntimeTotal(
  statsCache: null | undefined | Watchlist['statsCache'],
): boolean {
  return finiteAmount(statsCache?.eligibleRuntimeMinutes) != null
}

/**
 * Pace selection for the watchlist on screen.
 *
 * The same watchlist keeps the member's period and measure, and the measure is
 * corrected when this goal cannot show it. A different watchlist starts at that
 * goal's default, per day.
 *
 * @param watchlistId - Challenge whose selection this is
 * @param goalType - Challenge goal. A missing type is treated as count
 * @param selection - Selection already on screen. Omitted, or a different id, starts fresh
 * @param hasRuntimeTotal - Whether the list's runtime total is cached. See `hasListRuntimeTotal`
 * @returns The selection to store for this watchlist
 */
export function paceDisplayForWatchlist(
  watchlistId: number,
  goalType: ChallengeGoalType | null | undefined,
  selection?: ChallengePaceSelection,
  hasRuntimeTotal = true,
): ChallengePaceSelection {
  if (selection != null && selection.watchlistId === watchlistId) {
    return {
      display: resolveChallengePaceDisplay(goalType, selection.display, hasRuntimeTotal),
      watchlistId,
    }
  }

  return {
    display: resolveChallengePaceDisplay(goalType, undefined, hasRuntimeTotal),
    watchlistId,
  }
}

/**
 * Required daily rate in the units pace copy displays.
 *
 * Runtime cache values are minutes per day and come back as hours. Count and list-size
 * goals come back unchanged. A missing or non-finite rate is omitted.
 *
 * @param watchlist - Challenge settings plus cached pacing
 * @returns Hours for a runtime goal, otherwise the cached count rate
 */
export function requiredPerDayInDisplayUnits(watchlist: ChallengePaceSource): number | undefined {
  const amountPerDay = watchlist.statsCache?.requiredPerDay

  if (amountPerDay == null || !Number.isFinite(amountPerDay)) {
    return undefined
  }

  return toDisplayAmountPerDay(amountPerDay, getPaceUnit(watchlist))
}

/**
 * Measure and period the pace rows use for this goal.
 *
 * A runtime goal stays on hours. Count and list goals stay on titles unless the
 * caller asked a list goal for hours and the list has a runtime total. Week is kept either way.
 *
 * @param goalType - Challenge goal. A missing type is treated as count
 * @param display - Requested measure and period. Omitted means the goal default, per day
 * @param hasRuntimeTotal - Whether the list's runtime total is cached. See `hasListRuntimeTotal`
 * @returns A display this goal is allowed to show
 */
export function resolveChallengePaceDisplay(
  goalType: ChallengeGoalType | null | undefined,
  display?: ChallengePaceDisplay,
  hasRuntimeTotal = true,
): ChallengePaceDisplay {
  const fallback = defaultChallengePaceDisplay(goalType)

  if (!display) {
    return fallback
  }

  const measure = paceMeasures(goalType, hasRuntimeTotal).includes(display.measure)
    ? display.measure
    : fallback.measure

  return { measure, period: display.period }
}

// List size uses the cached target, which changes as titles are added or removed.
function countGoalUnits(watchlist: ChallengePaceSource): number | undefined {
  const { challenge, statsCache } = watchlist

  if (challenge?.goalType === 'list_size') {
    return statsCache?.goalCount ?? statsCache?.totalEligible
  }

  return challenge?.goalCount ?? statsCache?.goalCount ?? statsCache?.totalEligible
}

// Films when the list ignores TV. Otherwise titles.
function countPaceUnit(watchlist: ChallengePaceSource): PaceUnit {
  if (watchlist.challenge?.tvCountRule === 'movies_only') {
    return 'films'
  }

  return 'titles'
}

// Count goals start on titles. A runtime goal starts on hours. A list can switch later.
function defaultChallengePaceDisplay(
  goalType: ChallengeGoalType | null | undefined,
): ChallengePaceDisplay {
  return {
    measure: goalType === 'runtime_minutes' ? 'runtime' : 'count',
    period: 'day',
  }
}

// A finite number, or nothing when the cache left the rate out.
function finiteAmount(value: null | number | undefined): number | undefined {
  if (value == null || !Number.isFinite(value)) {
    return undefined
  }

  return value
}

// `~ 10.2 hrs / day`. Runtime amounts are minutes per day. Week is that rate times 7, rounded after scaling.
function formatPace(
  amountPerDay: number | undefined,
  unit: PaceUnit,
  period: ChallengePacePeriod,
): string {
  if (amountPerDay == null || !Number.isFinite(amountPerDay)) {
    return '—'
  }

  const scaled = toDisplayAmountPerDay(amountPerDay, unit) * PACE_PERIOD_DAYS[period]
  const rounded = Math.round(scaled * 10) / 10
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }).format(rounded)

  return `~ ${formatted} ${unit} / ${period}`
}

// Original pace is the goal spread across the whole window. Required pace is the rate still needed to finish on time.
function getChallengePaceRates(
  watchlist: ChallengePaceSource,
  display: ChallengePaceDisplay,
): ChallengePaceRateLabel[] {
  const unit = paceUnitForMeasure(watchlist, display.measure)

  return [
    {
      label: 'Original pace',
      value: formatPace(originalAmountPerDay(watchlist, display.measure), unit, display.period),
    },
    {
      label: 'Required pace',
      value: formatPace(requiredAmountPerDay(watchlist, display.measure), unit, display.period),
    },
  ]
}

// Runtime rates display as hours. Count and list-size rates follow the progress copy: films or titles.
function getPaceUnit(watchlist: ChallengePaceSource): PaceUnit {
  if (isRuntimeChallengeGoal(watchlist.challenge ?? {})) {
    return 'hrs'
  }

  return countPaceUnit(watchlist)
}

// Titles, or minutes, that original pace divides by the length of the window.
function goalAmount(
  watchlist: ChallengePaceSource,
  measure: ChallengePaceMeasure,
): number | undefined {
  if (measure === 'runtime') {
    return runtimeGoalMinutes(watchlist)
  }

  return countGoalUnits(watchlist)
}

// Hours rates for a list, keeping the list status so complete and overdue still win.
function listHoursPaceInput(
  watchlist: ChallengePaceSource,
  titleInput: ChallengePaceInput,
): ChallengePaceInput {
  const actualPerDay = listRuntimeActualPerDay(watchlist)
  const requiredPerDay = requiredAmountPerDay(watchlist, 'runtime')

  return {
    ...titleInput,
    actualPerDay,
    onTrack:
      actualPerDay != null && requiredPerDay != null ? actualPerDay >= requiredPerDay : undefined,
    requiredPerDay,
  }
}

// Completed minutes over days already elapsed. Day zero or a missing runtime leaves the rate out.
function listRuntimeActualPerDay(watchlist: ChallengePaceSource): number | undefined {
  const { statsCache } = watchlist
  const daysElapsed = finiteAmount(statsCache?.daysElapsed)
  const completedMinutes = finiteAmount(statsCache?.completedRuntimeMinutes)

  if (daysElapsed == null || daysElapsed <= 0 || completedMinutes == null) {
    return undefined
  }

  return completedMinutes / daysElapsed
}

// Goal size divided by the length of the window, in cache units (titles or minutes per day).
function originalAmountPerDay(
  watchlist: ChallengePaceSource,
  measure: ChallengePaceMeasure,
): number | undefined {
  const daysTotal = watchlist.statsCache?.daysTotal
  const goal = goalAmount(watchlist, measure)

  if (daysTotal == null || daysTotal <= 0 || goal == null) {
    return undefined
  }

  return goal / daysTotal
}

// Count goals and runtime goals use the cached rate. A list in hours uses minutes per day.
function paceBadge(
  watchlist: ChallengePaceSource,
  display: ChallengePaceDisplay,
): ChallengePaceBadge {
  const titleInput = toPaceInput(watchlist.statsCache)

  if (display.measure === 'count' || isRuntimeChallengeGoal(watchlist.challenge ?? {})) {
    return formatChallengePace(titleInput)
  }

  return formatChallengePace(listHoursPaceInput(watchlist, titleInput))
}

// Movies-only count goals say Films. Every other count goal says Titles.
function paceMeasureLabel(
  measure: ChallengePaceMeasure,
  tvCountRule: null | TvCountRule | undefined,
): string {
  if (measure === 'runtime') {
    return 'Hours'
  }

  if (tvCountRule === 'movies_only') {
    return 'Films'
  }

  return 'Titles'
}

// Count and runtime goals have one measure. A list goal has both, unless the cache has no
// runtime total for it, in which case hours has nothing to show.
function paceMeasures(
  goalType: ChallengeGoalType | null | undefined,
  hasRuntimeTotal: boolean,
): readonly ChallengePaceMeasure[] {
  if (goalType == null) {
    return PACE_MEASURES.count
  }

  if (goalType === 'list_size' && !hasRuntimeTotal) {
    return PACE_MEASURES.count
  }

  return PACE_MEASURES[goalType]
}

// Hours, or the count unit the progress copy already uses.
function paceUnitForMeasure(
  watchlist: ChallengePaceSource,
  measure: ChallengePaceMeasure,
): PaceUnit {
  if (measure === 'runtime') {
    return 'hrs'
  }

  return countPaceUnit(watchlist)
}

// The cached title or minute rate, except a list shown in hours: that rate is remaining runtime over days left.
// An empty list has no required title rate, so its hours pace stays blank too.
function requiredAmountPerDay(
  watchlist: ChallengePaceSource,
  measure: ChallengePaceMeasure,
): number | undefined {
  const { statsCache } = watchlist
  const requiredPerDay = finiteAmount(statsCache?.requiredPerDay)

  if (measure === 'count' || isRuntimeChallengeGoal(watchlist.challenge ?? {})) {
    return requiredPerDay
  }

  const daysRemaining = statsCache?.daysRemaining
  const remainingMinutes = finiteAmount(statsCache?.remainingRuntimeMinutes)

  if (
    requiredPerDay == null ||
    remainingMinutes == null ||
    daysRemaining == null ||
    daysRemaining <= 0
  ) {
    return undefined
  }

  return remainingMinutes / daysRemaining
}

// A runtime goal uses its stored minute target. A list uses the summed runtime of its titles.
function runtimeGoalMinutes(watchlist: ChallengePaceSource): number | undefined {
  const { challenge, statsCache } = watchlist

  if (isRuntimeChallengeGoal(challenge ?? {})) {
    return finiteAmount(
      challenge?.goalRuntimeMinutes ?? statsCache?.goalRuntimeMinutes ?? statsCache?.totalEligible,
    )
  }

  return finiteAmount(statsCache?.eligibleRuntimeMinutes)
}

// The hero styles the completed count apart from the goal (` / 52 titles`).
function splitDetailProgressLabel(label: string): { completed: string; goal: string } {
  const separator = ' / '
  const index = label.indexOf(separator)

  if (index === -1) {
    return { completed: label, goal: '' }
  }

  return { completed: label.slice(0, index), goal: label.slice(index) }
}

// Runtime cache values are minutes per day. Count rates are already titles or films.
function toDisplayAmountPerDay(amountPerDay: number, unit: PaceUnit): number {
  return unit === 'hrs' ? amountPerDay / 60 : amountPerDay
}

// Remaining must be non-zero when the cache is missing, or pace reports Complete.
function toPaceInput(stats: null | undefined | Watchlist['statsCache']): ChallengePaceInput {
  if (!stats) {
    return { remaining: 1, status: 'not_started' }
  }

  return {
    actualPerDay: stats.actualPerDay,
    daysRemaining: stats.daysRemaining,
    newTitlesSinceCompletion: stats.newTitlesSinceCompletion,
    onTrack: stats.onTrack,
    remaining: stats.remaining,
    requiredPerDay: stats.requiredPerDay,
    status: stats.status,
  }
}
