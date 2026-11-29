import type { JSONSchema4 } from 'json-schema'

export const WATCHLIST_STATS_CACHE_URI = 'plotline://schemas/watchlist-stats-cache.json'

export const watchlistStatsCacheObjectSchema: JSONSchema4 = {
  additionalProperties: false,
  properties: {
    actualPerDay: { type: 'number' },
    completed: { type: 'number' },
    completedAt: { type: 'string' },
    completedRuntimeMinutes: { type: 'number' },
    completedTitleCount: { type: 'number' },
    daysElapsed: { type: 'number' },
    daysRemaining: { type: 'number' },
    daysTotal: { type: 'number' },
    eligibleRuntimeMinutes: { type: 'number' },
    goalCount: { type: 'number' },
    goalRuntimeMinutes: { type: 'number' },
    inProgress: { type: 'number' },
    lastCalculatedAt: { type: 'string' },
    newTitlesSinceCompletion: { type: 'number' },
    onTrack: { type: 'boolean' },
    percentComplete: { type: 'number' },
    projectedFinishDate: { type: 'string' },
    remaining: { type: 'number' },
    remainingRuntimeMinutes: { type: 'number' },
    requiredPerDay: { type: 'number' },
    status: {
      enum: ['not_started', 'active', 'completed', 'overdue'],
      type: 'string',
    },
    totalEligible: { type: 'number' },
    unfinishedTitlesSinceCompletion: { type: 'number' },
  },
  required: [
    'totalEligible',
    'completed',
    'inProgress',
    'remaining',
    'percentComplete',
    'lastCalculatedAt',
  ],
  type: 'object',
}

export const watchlistStatsCacheSchema = {
  oneOf: [{ type: 'null' }, watchlistStatsCacheObjectSchema],
}
