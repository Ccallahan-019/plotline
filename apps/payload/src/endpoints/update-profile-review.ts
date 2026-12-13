import type { Endpoint, PayloadRequest } from 'payload'

import { updateOwnedProfileReview } from '../collections/reviews/upsertProfileReview'
import { parseJsonBody, requireProfileContext, requireServiceAuth } from './helpers'
import {
  parseProfileReviewPatch,
  profileReviewErrorResponse,
  readReviewRouteId,
} from './parse-profile-review'

/**
 * Updates one review owned by the signed-in profile.
 *
 * `PATCH /api/reviews/profile/:id` accepts `rating`, `body`, `containsSpoilers`,
 * and `visibility`. Omitted fields stay as they are. A blank `body` clears the
 * text. The write updates that id inside the profile/media lock. Missing and
 * unowned ids are both not found, including when the row disappears before the
 * update. This route does not insert a review.
 */
export const updateProfileReviewEndpoint: Endpoint = {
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

    const body = await parseJsonBody<unknown>(req)

    if (body instanceof Response) {
      return body
    }

    const parsed = parseProfileReviewPatch(body)

    if (parsed instanceof Response) {
      return parsed
    }

    const { profileId } = profileResult

    try {
      const review = await updateOwnedProfileReview(req, {
        profileId,
        reviewId,
        ...(parsed.rating !== undefined ? { rating: parsed.rating } : {}),
        ...(parsed.body !== undefined ? { body: parsed.body } : {}),
        ...(parsed.containsSpoilers !== undefined
          ? { containsSpoilers: parsed.containsSpoilers }
          : {}),
        ...(parsed.visibility !== undefined ? { visibility: parsed.visibility } : {}),
      })

      if (!review) {
        return Response.json({ error: 'Review not found' }, { status: 404 })
      }

      return Response.json({ review })
    } catch (error) {
      const response = profileReviewErrorResponse(error)

      if (response) {
        return response
      }

      throw error
    }
  },
  method: 'patch',
  path: '/profile/:id',
}
