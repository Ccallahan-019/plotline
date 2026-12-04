'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'

import { invalidateAfterLibraryMutation } from '@/features/library/services/invalidate-library-queries'

import type { AddTitlesToWatchlistsResult } from '../services/add-to-watchlists-sheet'

import { postAddTitlesToWatchlists } from '../services/fetch-add-titles-to-watchlists'
import { searchQueryKeys } from '../services/query-keys'

type UseAddTitlesToWatchlistsOptions = {
  onSuccess?: (result: AddTitlesToWatchlistsResult) => void
}

/**
 * Adds the selected search titles to each checked watchlist.
 *
 * The request is one `POST /api/library/add-to-lists`. Success refreshes library
 * and watchlist queries, then calls `onSuccess`.
 *
 * @param options.onSuccess - Called after the caches refresh, usually to clear the selection
 * @returns The mutation for the batch add
 */
export function useAddTitlesToWatchlists(options?: UseAddTitlesToWatchlistsOptions) {
  const queryClient = useQueryClient()
  const onSuccessRef = useRef(options?.onSuccess)
  onSuccessRef.current = options?.onSuccess

  return useMutation({
    mutationFn: postAddTitlesToWatchlists,
    onSuccess: (result) => {
      const { watchlistSlugs } = result

      invalidateAfterLibraryMutation(queryClient, {
        watchlistSlugs,
      })
      void queryClient.invalidateQueries({
        queryKey: searchQueryKeys.watchlistMembershipCounts(),
      })
      onSuccessRef.current?.(result)
    },
  })
}
