import type { MediaType } from '@plotline/shared/constants'

import { MediaTypeIcon } from '@/components/media/MediaTypeIcon'

type ActivityMediaTypeBadgeProps = {
  mediaType: MediaType | null
}

export function ActivityMediaTypeBadge({ mediaType }: ActivityMediaTypeBadgeProps) {
  if (mediaType == null) {
    return null
  }

  return <MediaTypeIcon mediaType={mediaType} />
}
