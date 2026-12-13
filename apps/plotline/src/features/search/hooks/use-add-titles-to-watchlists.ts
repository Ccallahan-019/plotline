'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { toast } from 'sonner'

import { invalidateAfterLibraryMutation } from '@/features/library/services/invalidate-library-queries'

import type { AddTitlesToWatchlistsResult } from '../services/add-to-watchlists-sheet'

import { addTitlesToWatchlistsToast } from '../services/add-to-watchlists-sheet'
import { postAddTitlesToWatchlists } from '../services/fetch-add-titles-to-watchlists'
import { searchQueryKeys } from '../services/query-keys'

type UseAddTitlesToWatchlistsOptions = {
  onSuccess?: (result: AddTitlesToWatchlistsResult) => void
}

/**
 * Adds the selected search titles to each checked watchlist.
 *
 * The request is one `POST /api/library/add-to-lists`. Success refreshes library
 * and watchlist queries, toasts the outcome, then calls `onSuccess`. A full add,
 * a partial add, and a no-op each have their own toast. Multi Select stays on;
 * `onSuccess` is what clears the selection and closes the sheet.
 *
 * @param options.onSuccess - Called after the caches refresh and the toast, usually to clear the selection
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
      showAddTitlesToWatchlistsToast(result)
      onSuccessRef.current?.(result)
    },
  })
}

// Shows the full-add, partial-add, or no-op toast for one batch result.
function showAddTitlesToWatchlistsToast(result: AddTitlesToWatchlistsResult) {
  const { description, message, tone } = addTitlesToWatchlistsToast(result)
  const options = { description }

  if (tone === 'success') {
    toast.success(message, options)
    return
  }

  toast.message(message, options)
}
