import type { Watchlist } from '@plotline/payload-types'

import { describe, expect, it } from 'vitest'

import {
  challengePaceMeasureOptions,
  getChallengeDetailView,
  hasListRuntimeTotal,
  paceDisplayForWatchlist,
  resolveChallengePaceDisplay,
} from '../challenge-detail-view'

describe('getChallengeDetailView', () => {
  it('uses the detail progress line and lists the four meta labels', () => {
    const view = getChallengeDetailView(
      watchlist({
        challenge: {
          dueDate: '2026-12-31',
          enabled: true,
          goalCount: 52,
          goalType: 'count',
          includeRewatches: false,
          tvCountRule: 'tv_by_episode',
        },
        statsCache: stats({
          actualPerDay: 2,
          completed: 31,
          daysRemaining: 10,
          onTrack: true,
          percentComplete: 60,
          remaining: 21,
          requiredPerDay: 1,
          status: 'active',
          totalEligible: 40,
        }),
      }),
    )

    expect(view.progressLabel).toBe('31 / 52 titles')
    expect(view.progressCompleted).toBe('31')
    expect(view.progressGoal).toBe(' / 52 titles')
    expect(view.paceLabel).toBe('Ahead of pace · 10 days left')
    expect(view.paceTone).toBe('ahead')
    expect(view.percentComplete).toBe(60)
    expect(view.meta).toEqual([
      { label: 'Goal type', value: 'Count' },
      { label: 'Due date', value: 'Dec 31, 2026' },
      { label: 'TV counting', value: 'By episode' },
      { label: 'Rewatches', value: 'Excluded' },
    ])
  })

  it('uses films for a movies-only count goal and hours for a runtime goal', () => {
    const films = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: 52, goalType: 'count', tvCountRule: 'movies_only' },
        statsCache: stats({ completed: 31, percentComplete: 60, remaining: 21, totalEligible: 52 }),
      }),
    )
    const hours = getChallengeDetailView(
      watchlist({
        challenge: {
          enabled: true,
          goalRuntimeMinutes: 6000,
          goalType: 'runtime_minutes',
        },
        statsCache: stats({
          completed: 2280,
          percentComplete: 38,
          remaining: 3720,
          totalEligible: 6000,
        }),
      }),
    )

    expect(films.progressLabel).toBe('31 / 52 films')
    expect(films.progressGoal).toBe(' / 52 films')
    expect(hours.progressLabel).toBe('38 / 100 hrs')
    expect(hours.progressCompleted).toBe('38')
    expect(hours.progressGoal).toBe(' / 100 hrs')
  })

  it('keeps a list size goal in titles or films when a runtime value is still stored', () => {
    const titles = getChallengeDetailView(
      watchlist({
        challenge: {
          enabled: true,
          goalCount: 52,
          goalRuntimeMinutes: 6000,
          goalType: 'list_size',
        },
        statsCache: stats({
          completed: 12,
          daysTotal: 10,
          goalCount: 40,
          percentComplete: 30,
          remaining: 28,
          requiredPerDay: 2.8,
          totalEligible: 40,
        }),
      }),
    )
    const films = getChallengeDetailView(
      watchlist({
        challenge: {
          enabled: true,
          goalCount: null,
          goalRuntimeMinutes: 6000,
          goalType: 'list_size',
          tvCountRule: 'movies_only',
        },
        statsCache: stats({
          completed: 12,
          daysTotal: 8,
          goalRuntimeMinutes: 6000,
          percentComplete: 75,
          remaining: 4,
          requiredPerDay: 0.5,
          totalEligible: 16,
        }),
      }),
    )

    expect(titles.progressLabel).toBe('12 / 40 titles')
    expect(titles.meta[0]).toEqual({ label: 'Goal type', value: 'List' })
    expect(titles.paceRates).toEqual([
      { label: 'Original pace', value: '~ 4.0 titles / day' },
      { label: 'Required pace', value: '~ 2.8 titles / day' },
    ])
    expect(films.progressLabel).toBe('12 / 16 films')
    expect(films.paceRates).toEqual([
      { label: 'Original pace', value: '~ 2.0 films / day' },
      { label: 'Required pace', value: '~ 0.5 films / day' },
    ])
  })

  it('reports the titles added after a list size challenge finished', () => {
    const latched = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: null, goalType: 'list_size' },
        statsCache: stats({
          completed: 10,
          completedAt: '2026-10-05T12:00:00.000Z',
          completedTitleCount: 10,
          goalCount: 10,
          newTitlesSinceCompletion: 1,
          percentComplete: 100,
          remaining: 0,
          status: 'completed',
          totalEligible: 10,
          unfinishedTitlesSinceCompletion: 1,
        }),
      }),
    )
    const watchedSince = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: null, goalType: 'list_size' },
        statsCache: stats({
          newTitlesSinceCompletion: 2,
          status: 'completed',
          unfinishedTitlesSinceCompletion: 0,
        }),
      }),
    )
    const open = getChallengeDetailView(watchlist({}))

    expect(latched.paceLabel).toBe('Completed - 1 New Title Added')
    expect(latched.progressCompleted).toBe('10')
    expect(latched.newTitlesSinceCompletion).toBe(1)
    expect(latched.unfinishedTitlesSinceCompletion).toBe(1)
    expect(watchedSince.unfinishedTitlesSinceCompletion).toBe(0)
    expect(open.newTitlesSinceCompletion).toBe(0)
    expect(open.unfinishedTitlesSinceCompletion).toBe(0)
  })

  it('shows the starting daily rate and the rate still needed to finish on time', () => {
    const titles = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: 52, goalType: 'count' },
        statsCache: stats({
          daysTotal: 20,
          requiredPerDay: 1.54,
          totalEligible: 40,
        }),
      }),
    )
    const films = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: 10, goalType: 'count', tvCountRule: 'movies_only' },
        statsCache: stats({ daysTotal: 4, requiredPerDay: 3 }),
      }),
    )
    const hours = getChallengeDetailView(
      watchlist({
        challenge: {
          enabled: true,
          goalRuntimeMinutes: 2400,
          goalType: 'runtime_minutes',
        },
        statsCache: stats({
          daysTotal: 20,
          goalRuntimeMinutes: 2400,
          requiredPerDay: 614.4,
          totalEligible: 2400,
        }),
      }),
    )
    const unknown = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: 52, goalType: 'count' },
        statsCache: null,
      }),
    )

    expect(titles.paceRates).toEqual([
      { label: 'Original pace', value: '~ 2.6 titles / day' },
      { label: 'Required pace', value: '~ 1.5 titles / day' },
    ])
    expect(films.paceRates).toEqual([
      { label: 'Original pace', value: '~ 2.5 films / day' },
      { label: 'Required pace', value: '~ 3.0 films / day' },
    ])
    expect(hours.paceRates).toEqual([
      { label: 'Original pace', value: '~ 2.0 hrs / day' },
      { label: 'Required pace', value: '~ 10.2 hrs / day' },
    ])
    expect(unknown.paceRates).toEqual([
      { label: 'Original pace', value: '—' },
      { label: 'Required pace', value: '—' },
    ])
  })

  it('scales the same daily rate to a week and keeps a count goal on titles', () => {
    const titles = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: 52, goalType: 'count' },
        statsCache: stats({
          daysTotal: 20,
          requiredPerDay: 1.54,
          totalEligible: 40,
        }),
      }),
      { measure: 'runtime', period: 'week' },
    )
    const films = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: 10, goalType: 'count', tvCountRule: 'movies_only' },
        statsCache: stats({ daysTotal: 4, requiredPerDay: 3 }),
      }),
      { measure: 'count', period: 'week' },
    )
    const hours = getChallengeDetailView(
      watchlist({
        challenge: {
          enabled: true,
          goalRuntimeMinutes: 2400,
          goalType: 'runtime_minutes',
        },
        statsCache: stats({
          daysTotal: 20,
          goalRuntimeMinutes: 2400,
          requiredPerDay: 614.4,
          totalEligible: 2400,
        }),
      }),
      { measure: 'count', period: 'week' },
    )

    expect(titles.paceRates).toEqual([
      { label: 'Original pace', value: '~ 18.2 titles / week' },
      { label: 'Required pace', value: '~ 10.8 titles / week' },
    ])
    expect(films.paceRates).toEqual([
      { label: 'Original pace', value: '~ 17.5 films / week' },
      { label: 'Required pace', value: '~ 21.0 films / week' },
    ])
    expect(hours.paceRates).toEqual([
      { label: 'Original pace', value: '~ 14.0 hrs / week' },
      { label: 'Required pace', value: '~ 71.7 hrs / week' },
    ])
  })

  it('uses list runtime for an hours pace and leaves the rate blank when a title has no length', () => {
    const hours = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalType: 'list_size' },
        statsCache: stats({
          daysRemaining: 5,
          daysTotal: 10,
          eligibleRuntimeMinutes: 6000,
          goalCount: 4,
          remainingRuntimeMinutes: 3000,
          requiredPerDay: 0.4,
        }),
      }),
      { measure: 'runtime', period: 'day' },
    )
    const week = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalType: 'list_size', tvCountRule: 'movies_only' },
        statsCache: stats({
          daysRemaining: 5,
          daysTotal: 10,
          eligibleRuntimeMinutes: 6000,
          goalCount: 4,
          remainingRuntimeMinutes: 3000,
          requiredPerDay: 0.4,
        }),
      }),
      { measure: 'runtime', period: 'week' },
    )
    const unknown = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalType: 'list_size' },
        statsCache: stats({
          daysRemaining: 5,
          daysTotal: 10,
          goalCount: 4,
          requiredPerDay: 0.4,
        }),
      }),
      { measure: 'runtime', period: 'day' },
    )
    const finished = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalType: 'list_size' },
        statsCache: stats({
          daysRemaining: 5,
          daysTotal: 10,
          eligibleRuntimeMinutes: 900,
          goalCount: 3,
          remainingRuntimeMinutes: 0,
          requiredPerDay: 0,
        }),
      }),
      { measure: 'runtime', period: 'day' },
    )
    const empty = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalType: 'list_size' },
        statsCache: stats({
          daysRemaining: 20,
          daysTotal: 30,
          eligibleRuntimeMinutes: 0,
          goalCount: 0,
          remainingRuntimeMinutes: 0,
        }),
      }),
      { measure: 'runtime', period: 'day' },
    )

    expect(hours.paceRates).toEqual([
      { label: 'Original pace', value: '~ 10.0 hrs / day' },
      { label: 'Required pace', value: '~ 10.0 hrs / day' },
    ])
    expect(week.paceRates).toEqual([
      { label: 'Original pace', value: '~ 70.0 hrs / week' },
      { label: 'Required pace', value: '~ 70.0 hrs / week' },
    ])
    // Without a runtime total the hours request shows titles pace instead of blank rows.
    expect(unknown.paceRates).toEqual([
      { label: 'Original pace', value: '~ 0.4 titles / day' },
      { label: 'Required pace', value: '~ 0.4 titles / day' },
    ])
    expect(finished.paceRates).toEqual([
      { label: 'Original pace', value: '~ 1.5 hrs / day' },
      { label: 'Required pace', value: '~ 0.0 hrs / day' },
    ])
    expect(empty.paceRates).toEqual([
      { label: 'Original pace', value: '~ 0.0 hrs / day' },
      { label: 'Required pace', value: '—' },
    ])
  })

  it('judges a list in hours by runtime pace', () => {
    const behindInHours = watchlist({
      challenge: { enabled: true, goalType: 'list_size' },
      statsCache: stats({
        actualPerDay: 2,
        completedRuntimeMinutes: 60,
        daysElapsed: 10,
        daysRemaining: 10,
        daysTotal: 20,
        eligibleRuntimeMinutes: 5460,
        onTrack: true,
        remaining: 4,
        remainingRuntimeMinutes: 5400,
        requiredPerDay: 0.4,
        status: 'active',
      }),
    })
    const aheadInHours = watchlist({
      challenge: { enabled: true, goalType: 'list_size' },
      statsCache: stats({
        actualPerDay: 0.1,
        completedRuntimeMinutes: 3000,
        daysElapsed: 10,
        daysRemaining: 10,
        eligibleRuntimeMinutes: 3600,
        onTrack: false,
        remaining: 4,
        remainingRuntimeMinutes: 600,
        requiredPerDay: 1,
        status: 'active',
      }),
    })
    const missingRuntime = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalType: 'list_size' },
        statsCache: stats({
          actualPerDay: 2,
          daysElapsed: 10,
          daysRemaining: 10,
          onTrack: true,
          requiredPerDay: 0.4,
          status: 'active',
        }),
      }),
      { measure: 'runtime', period: 'day' },
    )
    const overdue = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalType: 'list_size' },
        statsCache: stats({
          completedRuntimeMinutes: 3000,
          daysElapsed: 10,
          daysRemaining: 0,
          eligibleRuntimeMinutes: 3600,
          remainingRuntimeMinutes: 600,
          status: 'overdue',
        }),
      }),
      { measure: 'runtime', period: 'day' },
    )

    expect(getChallengeDetailView(behindInHours).paceTone).toBe('ahead')
    expect(
      getChallengeDetailView(behindInHours, { measure: 'runtime', period: 'day' }),
    ).toMatchObject({
      paceLabel: 'Behind pace · 10 days left',
      paceTone: 'destructive',
    })
    expect(getChallengeDetailView(aheadInHours).paceTone).toBe('destructive')
    expect(
      getChallengeDetailView(aheadInHours, { measure: 'runtime', period: 'day' }).paceTone,
    ).toBe('ahead')
    // No runtime total is cached, so the hours request falls back to titles pace.
    expect(missingRuntime.paceTone).toBe('ahead')
    expect(missingRuntime.paceLabel).toBe('Ahead of pace · 10 days left')
    expect(overdue.paceLabel).toBe('Overdue')
    expect(overdue.paceTone).toBe('destructive')
  })

  it('resets pace display for another watchlist and keeps it on the same one', () => {
    const hoursWeek = paceDisplayForWatchlist(1, 'list_size', {
      display: { measure: 'runtime', period: 'week' },
      watchlistId: 1,
    })

    expect(hoursWeek.display).toEqual({ measure: 'runtime', period: 'week' })
    expect(paceDisplayForWatchlist(2, 'list_size', hoursWeek)).toEqual({
      display: { measure: 'count', period: 'day' },
      watchlistId: 2,
    })
    expect(paceDisplayForWatchlist(1, 'count', hoursWeek).display).toEqual({
      measure: 'count',
      period: 'week',
    })
  })

  it('hides the hours measure for a list that has no runtime total', () => {
    expect(hasListRuntimeTotal(stats({ eligibleRuntimeMinutes: 0 }))).toBe(true)
    expect(hasListRuntimeTotal(stats({ eligibleRuntimeMinutes: 5460 }))).toBe(true)
    expect(hasListRuntimeTotal(stats({}))).toBe(false)
    expect(hasListRuntimeTotal(null)).toBe(false)
    expect(challengePaceMeasureOptions('list_size', 'tv_by_episode', false)).toEqual([
      { label: 'Titles', value: 'count' },
    ])
    expect(challengePaceMeasureOptions('list_size', 'movies_only', false)).toEqual([
      { label: 'Films', value: 'count' },
    ])
    // Runtime goals use their own target, so they never depend on the list total.
    expect(challengePaceMeasureOptions('runtime_minutes', null, false)).toEqual([
      { label: 'Hours', value: 'runtime' },
    ])
    expect(
      resolveChallengePaceDisplay('list_size', { measure: 'runtime', period: 'week' }, false),
    ).toEqual({ measure: 'count', period: 'week' })
    expect(
      paceDisplayForWatchlist(
        1,
        'list_size',
        { display: { measure: 'runtime', period: 'day' }, watchlistId: 1 },
        false,
      ).display,
    ).toEqual({ measure: 'count', period: 'day' })
  })

  it('offers hours only on a list, and films when the list is movies only', () => {
    expect(challengePaceMeasureOptions('count', 'tv_as_series')).toEqual([
      { label: 'Titles', value: 'count' },
    ])
    expect(challengePaceMeasureOptions('count', 'movies_only')).toEqual([
      { label: 'Films', value: 'count' },
    ])
    expect(challengePaceMeasureOptions('runtime_minutes', null)).toEqual([
      { label: 'Hours', value: 'runtime' },
    ])
    expect(challengePaceMeasureOptions('list_size', 'tv_by_episode')).toEqual([
      { label: 'Titles', value: 'count' },
      { label: 'Hours', value: 'runtime' },
    ])
    expect(challengePaceMeasureOptions('list_size', 'movies_only')).toEqual([
      { label: 'Films', value: 'count' },
      { label: 'Hours', value: 'runtime' },
    ])
    expect(challengePaceMeasureOptions(null, null)).toEqual([{ label: 'Titles', value: 'count' }])
    expect(resolveChallengePaceDisplay('count', { measure: 'runtime', period: 'week' })).toEqual({
      measure: 'count',
      period: 'week',
    })
    expect(resolveChallengePaceDisplay('runtime_minutes')).toEqual({
      measure: 'runtime',
      period: 'day',
    })
    expect(
      resolveChallengePaceDisplay('list_size', { measure: 'runtime', period: 'week' }),
    ).toEqual({
      measure: 'runtime',
      period: 'week',
    })
  })

  it('keeps a challenge without stats neutral instead of complete', () => {
    const view = getChallengeDetailView(
      watchlist({
        challenge: { enabled: true, goalCount: 52, goalType: 'count' },
        statsCache: null,
      }),
    )

    expect(view.paceLabel).toBe('Not started')
    expect(view.paceTone).toBe('neutral')
    expect(view.percentComplete).toBe(0)
    expect(view.progressLabel).toBe('0 / 52 titles')
  })

  it('marks a slow or overdue pace as destructive', () => {
    const behind = getChallengeDetailView(
      watchlist({
        statsCache: stats({
          actualPerDay: 0.2,
          daysRemaining: 4,
          onTrack: false,
          remaining: 6,
          requiredPerDay: 1,
          status: 'active',
        }),
      }),
    )
    const overdue = getChallengeDetailView(
      watchlist({
        statsCache: stats({ remaining: 6, status: 'overdue' }),
      }),
    )

    expect(behind.paceLabel).toBe('Behind pace · 4 days left')
    expect(behind.paceTone).toBe('destructive')
    expect(overdue.paceLabel).toBe('Overdue')
    expect(overdue.paceTone).toBe('destructive')
  })
})

function stats(
  overrides: Partial<NonNullable<Watchlist['statsCache']>>,
): NonNullable<Watchlist['statsCache']> {
  return {
    completed: 4,
    inProgress: 0,
    lastCalculatedAt: '2026-06-01T00:00:00.000Z',
    percentComplete: 40,
    remaining: 6,
    totalEligible: 10,
    ...overrides,
  }
}

function watchlist(
  overrides: Partial<Pick<Watchlist, 'challenge' | 'statsCache'>>,
): Pick<Watchlist, 'challenge' | 'statsCache'> {
  return {
    challenge: { enabled: true, goalCount: 10, goalType: 'count' },
    statsCache: stats({}),
    ...overrides,
  }
}
