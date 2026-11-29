import type { ComputeWatchlistStatsInput, StatsMembershipInput, WatchlistStatsCache } from './types'

import { filterMembershipsByTvRule } from './applyTvCountRule'
import { refreshChallengePacing } from './refreshChallengePacing'

type CompletionLatch = Required<Pick<WatchlistStatsCache, 'completedAt' | 'completedTitleCount'>>

type LatchedCompletion = CompletionLatch &
  Required<
    Pick<WatchlistStatsCache, 'newTitlesSinceCompletion' | 'unfinishedTitlesSinceCompletion'>
  >

type ListRuntimeMinutes = {
  completed: number
  remaining: number
  total: number
}

type MembershipTotals = {
  completed: number
  inProgress: number
  totalEligible: number
}

type TitlesAddedSinceCompletion = {
  added: number
  unfinished: number
}

/**
 * Totals for one watchlist from its memberships and challenge settings.
 *
 * A list-size goal counts each qualifying title once. Its target is the titles on
 * the list, so it would move with every add or remove. The first time every title is
 * done, the cache latches `completedAt` and the title count, and keeps reporting
 * `n of n` complete. `newTitlesSinceCompletion` counts qualifying titles added
 * after that finish, and `unfinishedTitlesSinceCompletion` counts the ones still
 * open. The latch carries over from `previousStats` while every title that was on the
 * list at the finish is still watched; marking one unwatched drops it and measures live.
 * Reopen measures the list live, and keeps the stored finish when every current title is
 * already watched. Reset ignores the stored finish, for a change to which titles qualify.
 * An empty list-size goal that never finished is not started, or overdue past due.
 * A list-size goal also stores the runtime of those titles when every one of them
 * has a length, so the detail card can show an hours pace. The first finish stores
 * that total on the latch. Later recalculations keep it, so removing a finished title
 * does not shrink the hours, and titles added after the finish stay out of the sum.
 *
 * @param input.previousStats - Stored latch fields and the runtime total saved with that finish. A missing latch starts a new one when the list is fully watched
 * @param input.reopenCompletion - Measure live again. A fully watched list keeps `previousStats`
 * @param input.resetCompletion - Discard `previousStats`. A fully watched list latches a new finish
 * @returns The stats cache, with pacing when the challenge is enabled
 */
export function computeWatchlistStats(input: ComputeWatchlistStatsInput): WatchlistStatsCache {
  const referenceDate = input.referenceDate ?? new Date()
  const challenge = input.challenge
  const qualifyingMemberships = filterMembershipsByTvRule(
    input.memberships,
    challenge?.tvCountRule,
  ).filter(isActiveMembership)

  const goalType = challenge?.goalType ?? 'count'
  const isListSizeGoal = challenge?.enabled === true && goalType === 'list_size'
  const totals = isListSizeGoal
    ? countUnweightedTitles(qualifyingMemberships)
    : sumWeightedUnits(qualifyingMemberships)

  let completedCount = totals.completed
  let completion: LatchedCompletion | null = null
  let totalEligible = totals.totalEligible
  let remaining = Math.max(0, totalEligible - totals.completed)
  let goalCount: number | undefined
  let goalRuntimeMinutes: number | undefined
  let completedRuntimeMinutes: number | undefined
  let remainingRuntimeMinutes: number | undefined

  if (challenge?.enabled && goalType === 'runtime_minutes') {
    goalRuntimeMinutes = challenge.goalRuntimeMinutes ?? totals.totalEligible
    totalEligible = goalRuntimeMinutes
    completedRuntimeMinutes = totals.completed
    remainingRuntimeMinutes = Math.max(0, goalRuntimeMinutes - totals.completed)
    remaining = remainingRuntimeMinutes
  } else if (isListSizeGoal) {
    const latch = resolveCompletionLatch({
      memberships: qualifyingMemberships,
      previous: input.previousStats,
      referenceDate,
      reopen: input.reopenCompletion === true,
      reset: input.resetCompletion === true,
      totals,
    })

    if (latch) {
      // Finished once, so the target stays at the titles that were done.
      const added = titlesAddedSinceCompletion(qualifyingMemberships, latch.completedAt)

      completedCount = latch.completedTitleCount
      completion = {
        ...latch,
        newTitlesSinceCompletion: added.added,
        unfinishedTitlesSinceCompletion: added.unfinished,
      }
      goalCount = latch.completedTitleCount
      remaining = 0
    } else {
      // The target is the qualifying titles currently on the list.
      goalCount = totals.totalEligible
      remaining = Math.max(0, goalCount - totals.completed)
    }

    totalEligible = goalCount
  } else if (challenge?.enabled && goalType === 'count') {
    goalCount = challenge.goalCount ?? totals.totalEligible
    totalEligible = goalCount
    remaining = Math.max(0, goalCount - totals.completed)
  }

  const percentComplete =
    totalEligible > 0 ? Math.min(100, Math.round((completedCount / totalEligible) * 100)) : 0

  const stats: WatchlistStatsCache = {
    completed: completedCount,
    inProgress: totals.inProgress,
    lastCalculatedAt: referenceDate.toISOString(),
    percentComplete,
    remaining,
    totalEligible,
  }

  if (goalCount != null) {
    stats.goalCount = goalCount
  }

  if (completion) {
    Object.assign(stats, completion)
  }

  if (goalRuntimeMinutes != null) {
    stats.goalRuntimeMinutes = goalRuntimeMinutes
    stats.completedRuntimeMinutes = completedRuntimeMinutes
    stats.remainingRuntimeMinutes = remainingRuntimeMinutes
  }

  if (isListSizeGoal) {
    const runtime = listGoalRuntime(qualifyingMemberships, completion, input.previousStats)

    if (runtime) {
      stats.eligibleRuntimeMinutes = runtime.total
      stats.completedRuntimeMinutes = runtime.completed
      stats.remainingRuntimeMinutes = runtime.remaining
    }
  }

  if (challenge?.enabled) {
    return refreshChallengePacing({
      challenge,
      referenceDate,
      stats,
      watchlistCreatedAt: input.watchlistCreatedAt,
    })
  }

  return stats
}

// One title per membership. Goal weight is not the unit, so a weight left over from another
// goal type (a skipped row is not rewritten on a goal change) cannot change a list-size total.
function countUnweightedTitles(memberships: StatsMembershipInput[]): MembershipTotals {
  return memberships.reduce<MembershipTotals>(
    (totals, membership) => ({
      completed: totals.completed + (membership.listStatus === 'completed' ? 1 : 0),
      inProgress: totals.inProgress + (membership.listStatus === 'in_progress' ? 1 : 0),
      totalEligible: totals.totalEligible + 1,
    }),
    { completed: 0, inProgress: 0, totalEligible: 0 },
  )
}

// True when every title that was on the list at the finish is still watched. A title added
// later may be open, but an older one going back to unwatched means the finish no longer holds.
function finishedTitlesStillWatched(
  memberships: readonly StatsMembershipInput[],
  completedAt: string,
): boolean {
  return memberships.every(
    (membership) =>
      isAddedAfterCompletion(membership.addedAt, completedAt) ||
      membership.listStatus === 'completed',
  )
}

function getCompletedWeight(membership: StatsMembershipInput): number {
  if (membership.listStatus !== 'completed') {
    return 0
  }

  return membership.goalWeight ?? 1
}

function getEligibleWeight(membership: StatsMembershipInput): number {
  return membership.goalWeight ?? 1
}

function getInProgressWeight(membership: StatsMembershipInput): number {
  if (membership.listStatus !== 'in_progress') {
    return 0
  }

  return membership.goalWeight ?? 1
}

function isActiveMembership(membership: StatsMembershipInput): boolean {
  return membership.listStatus !== 'skipped' && membership.countsTowardGoal !== false
}

function isAddedAfterCompletion(addedAt: string, completedAt: string): boolean {
  const added = Date.parse(addedAt)
  const completed = Date.parse(completedAt)

  return !Number.isNaN(added) && !Number.isNaN(completed) && added > completed
}

// The runtime total saved with this same finish. A new latch, or a latch that never stored
// one, has nothing to reuse. A negative or non-finite value is ignored.
function latchedRuntimeMinutes(
  completion: LatchedCompletion | null,
  previous: ComputeWatchlistStatsInput['previousStats'],
): number | undefined {
  if (completion == null || previous?.completedAt !== completion.completedAt) {
    return undefined
  }

  const minutes = previous.eligibleRuntimeMinutes

  if (minutes == null || !Number.isFinite(minutes) || minutes < 0) {
    return undefined
  }

  return minutes
}

// Minutes for the list-size hours pace. A continuing latch reuses the total stored at the
// finish. Otherwise the sum comes from the titles on the list now.
function listGoalRuntime(
  memberships: readonly StatsMembershipInput[],
  completion: LatchedCompletion | null,
  previous: ComputeWatchlistStatsInput['previousStats'],
): ListRuntimeMinutes | undefined {
  const snapshot = latchedRuntimeMinutes(completion, previous)

  if (snapshot != null) {
    return { completed: snapshot, remaining: 0, total: snapshot }
  }

  return listGoalRuntimeMinutes(memberships, completion?.completedAt)
}

// Minutes for the titles a list-size hours pace covers. An unfinished title keeps its full
// runtime in the remainder until it is completed. A latched finish excludes later adds and
// has nothing left. One title without a length omits the whole sum.
function listGoalRuntimeMinutes(
  memberships: readonly StatsMembershipInput[],
  completedAt: string | undefined,
): ListRuntimeMinutes | undefined {
  const included =
    completedAt == null
      ? memberships
      : memberships.filter((membership) => !isAddedAfterCompletion(membership.addedAt, completedAt))

  let completed = 0
  let total = 0

  for (const membership of included) {
    const minutes = titleRuntimeMinutes(membership)

    if (minutes == null) {
      return undefined
    }

    total += minutes

    if (completedAt != null || membership.listStatus === 'completed') {
      completed += minutes
    }
  }

  if (completedAt != null) {
    return { completed: total, remaining: 0, total }
  }

  return { completed, remaining: total - completed, total }
}

// The stored latch while it still holds, or a new one when every qualifying title on a
// non-empty list is done. Reopen drops the latch unless the list is already fully watched, so
// that finish time stays put. Reset ignores the stored latch, for rule changes that alter
// which titles qualify.
function resolveCompletionLatch(options: {
  memberships: readonly StatsMembershipInput[]
  previous: ComputeWatchlistStatsInput['previousStats']
  referenceDate: Date
  reopen: boolean
  reset: boolean
  totals: MembershipTotals
}): CompletionLatch | null {
  const { memberships, referenceDate, reopen, reset, totals } = options
  const stored = reset ? null : storedCompletionLatch(options.previous)
  const fullyWatched = totals.totalEligible > 0 && totals.completed >= totals.totalEligible

  if (reopen) {
    return fullyWatched ? stored : null
  }

  if (stored && finishedTitlesStillWatched(memberships, stored.completedAt)) {
    return stored
  }

  if (fullyWatched) {
    return {
      completedAt: referenceDate.toISOString(),
      completedTitleCount: totals.totalEligible,
    }
  }

  return null
}

function storedCompletionLatch(
  previous: ComputeWatchlistStatsInput['previousStats'],
): CompletionLatch | null {
  if (previous?.completedAt == null || previous.completedTitleCount == null) {
    return null
  }

  return {
    completedAt: previous.completedAt,
    completedTitleCount: previous.completedTitleCount,
  }
}

// Completed, in-progress, and eligible units from each membership's goal weight.
function sumWeightedUnits(memberships: StatsMembershipInput[]): MembershipTotals {
  return {
    completed: memberships.reduce((sum, membership) => sum + getCompletedWeight(membership), 0),
    inProgress: memberships.reduce((sum, membership) => sum + getInProgressWeight(membership), 0),
    totalEligible: memberships.reduce((sum, membership) => sum + getEligibleWeight(membership), 0),
  }
}

// A movie is its runtime. A series is episode count times average episode runtime, because
// `media.runtime` stores the typical episode length. A missing length cannot be summed.
function titleRuntimeMinutes(membership: StatsMembershipInput): number | undefined {
  const { mediaType, runtime, tvMeta } = membership.media
  const episodeCount = tvMeta?.episodeCount

  if (runtime == null || !Number.isFinite(runtime) || runtime < 0) {
    return undefined
  }

  if (mediaType === 'movie') {
    return runtime
  }

  if (episodeCount == null || !Number.isFinite(episodeCount) || episodeCount <= 0) {
    return undefined
  }

  return episodeCount * runtime
}

// Qualifying titles added strictly after the finish. Removing an older title does not cancel a later add.
function titlesAddedSinceCompletion(
  memberships: readonly StatsMembershipInput[],
  completedAt: string,
): TitlesAddedSinceCompletion {
  return memberships.reduce<TitlesAddedSinceCompletion>(
    (counts, membership) => {
      if (!isAddedAfterCompletion(membership.addedAt, completedAt)) {
        return counts
      }

      return {
        added: counts.added + 1,
        unfinished: counts.unfinished + (membership.listStatus === 'completed' ? 0 : 1),
      }
    },
    { added: 0, unfinished: 0 },
  )
}
