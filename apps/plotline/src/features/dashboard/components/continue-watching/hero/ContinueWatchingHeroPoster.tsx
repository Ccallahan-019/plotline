import { MediaPoster } from '@/components/media/MediaPoster'

import { ContinueWatchingStalledBadge } from '../ContinueWatchingStalledBadge'

type ContinueWatchingHeroPosterProps = {
  src: null | string
  stalledLabel: null | string
}

export function ContinueWatchingHeroPoster({ src, stalledLabel }: ContinueWatchingHeroPosterProps) {
  return (
    <div className="relative w-32 shrink-0">
      <MediaPoster alt="" className="rounded-md" ratio={2 / 3} sizes="128px" src={src} />
      <ContinueWatchingStalledBadge
        className="absolute top-2 left-2 max-w-[calc(100%-1rem)]"
        label={stalledLabel}
      />
    </div>
  )
}
