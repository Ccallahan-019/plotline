import type { Endpoint, PayloadRequest } from 'payload'

import { upsertProfileReview } from '../collections/reviews/upsertProfileReview'
import { parseJsonBody, requireProfileContext, requireServiceAuth } from './helpers'
import {
  parseUpsertProfileReviewBody,
  profileReviewErrorResponse,
} from './parse-profile-review'

/**
 * Creates or updates the signed-in profile's review for one media row.
 *
 * `PUT /api/reviews/profile` requires `mediaId` and `rating` (0.5–10, half steps).
 * `body`, `containsSpoilers`, `visibility`, and `watchedAt` are optional. An omitted
 * `body` is not sent, so existing text stays. Null or blank text clears it. The
 * profile comes from the service user, and the media row must already exist.
 */
export const upsertProfileReviewEndpoint: Endpoint = {
  handler: async (req: PayloadRequest) => {
    const unauthorized = await requireServiceAuth(req)

    if (unauthorized) {
      return unauthorized
    }

    const profileResult = await requireProfileContext(req)

    if (profileResult instanceof Response) {
      return profileResult
    }

    const body = await parseJsonBody<unknown>(req)

    if (body instanceof Response) {
      return body
    }

    const parsed = parseUpsertProfileReviewBody(body)

    if (parsed instanceof Response) {
      return parsed
    }

    const media = await req.payload.find({
      collection: 'media',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
      where: {
        id: {
          equals: parsed.mediaId,
        },
      },
    })

    if (!media.docs[0]) {
      return Response.json({ error: 'Media not found' }, { status: 404 })
    }

    const { profileId } = profileResult

    try {
      const review = await upsertProfileReview(req, {
        mediaId: parsed.mediaId,
        profileId,
        rating: parsed.rating,
        ...(parsed.body !== undefined ? { body: parsed.body } : {}),
        ...(parsed.containsSpoilers !== undefined
          ? { containsSpoilers: parsed.containsSpoilers }
          : {}),
        ...(parsed.visibility !== undefined ? { visibility: parsed.visibility } : {}),
        ...(parsed.watchedAt !== undefined ? { watchedAt: parsed.watchedAt } : {}),
      })

      return Response.json({ review })
    } catch (error) {
      const response = profileReviewErrorResponse(error)

      if (response) {
        return response
      }

      throw error
    }
  },
  method: 'put',
  path: '/profile',
}
