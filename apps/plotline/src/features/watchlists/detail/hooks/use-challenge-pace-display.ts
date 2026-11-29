'use client'

import type { Watchlist } from '@plotline/payload-types'

import { useState } from 'react'

import {
  CHALLENGE_PACE_PERIOD_OPTIONS,
  type ChallengePaceChoice,
  type ChallengePaceDisplay,
  type ChallengePaceMeasure,
  challengePaceMeasureOptions,
  type ChallengePacePeriod,
  type ChallengePaceSelection,
  paceDisplayForWatchlist,
} from '../services/challenge-detail-view'

type UseChallengePaceDisplayResult = {
  display: ChallengePaceDisplay
  measureOptions: ChallengePaceChoice<ChallengePaceMeasure>[]
  periodOptions: readonly ChallengePaceChoice<ChallengePacePeriod>[]
  setMeasure: (measure: ChallengePaceMeasure) => void
  setPeriod: (period: ChallengePacePeriod) => void
}

/**
 * Day/week and titles/hours selection for one challenge's pace rows.
 *
 * `ChallengeProgressCard` is keyed by watchlist id, so a different challenge
 * mounts a fresh selection at that goal's default, per day. On the same
 * challenge the period stays until the member changes it. The measure shown
 * falls back to the goal's own unit when the stored one is not allowed: count
 * and list goals start on titles, a runtime goal on hours. Only a list goal
 * can switch to hours.
 *
 * @param watchlistId - Challenge whose selection this is
 * @param challenge - Goal type and TV rule. A missing goal type is treated as count
 * @returns The display to format, the toggles to render, and a setter for each axis
 */
export function useChallengePaceDisplay(
  watchlistId: number,
  challenge: null | undefined | Watchlist['challenge'],
): UseChallengePaceDisplayResult {
  const goalType = challenge?.goalType
  const [selection, setSelection] = useState<ChallengePaceSelection>(() =>
    paceDisplayForWatchlist(watchlistId, goalType),
  )
  const current = paceDisplayForWatchlist(watchlistId, goalType, selection)

  function setMeasure(measure: ChallengePaceMeasure) {
    setSelection((previous) =>
      paceDisplayForWatchlist(watchlistId, goalType, {
        display: { ...previous.display, measure },
        watchlistId,
      }),
    )
  }

  function setPeriod(period: ChallengePacePeriod) {
    setSelection((previous) =>
      paceDisplayForWatchlist(watchlistId, goalType, {
        display: { ...previous.display, period },
        watchlistId,
      }),
    )
  }

  return {
    display: current.display,
    measureOptions: challengePaceMeasureOptions(goalType, challenge?.tvCountRule),
    periodOptions: CHALLENGE_PACE_PERIOD_OPTIONS,
    setMeasure,
    setPeriod,
  }
}
