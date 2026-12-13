import type { Endpoint, PayloadRequest } from 'payload'

import { deleteProfileReview } from '../collections/reviews/deleteProfileReview'
import { requireProfileContext, requireServiceAuth } from './helpers'
import { profileReviewErrorResponse, readReviewRouteId } from './parse-profile-review'

/**
 * Deletes one review owned by the signed-in profile.
 *
 * `DELETE /api/reviews/profile/:id` removes that single row. Missing and unowned
 * ids are both not found.
 */
export const deleteProfileReviewEndpoint: Endpoint = {
  handler: async (req: PayloadRequest) => {
    const unauthorized = await requireServiceAuth(req)

    if (unauthorized) {
      return unauthorized
    }

    const profileResult = await requireProfileContext(req)

    if (profileResult instanceof Response) {
      return profileResult
    }

    const reviewId = readReviewRouteId(req)

    if (reviewId === null) {
      return Response.json({ error: 'Review id is required' }, { status: 400 })
    }

    const { profileId } = profileResult

    try {
      const review = await deleteProfileReview(req, { profileId, reviewId })

      if (!review) {
        return Response.json({ error: 'Review not found' }, { status: 404 })
      }

      return Response.json({ id: review.id })
    } catch (error) {
      const response = profileReviewErrorResponse(error)

      if (response) {
        return response
      }

      throw error
    }
  },
  method: 'delete',
  path: '/profile/:id',
}
