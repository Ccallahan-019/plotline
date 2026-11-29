import Link from 'next/link'

import { MediaBackdropCard } from '@/components/media/MediaBackdropCard'
import { Badge } from '@/components/ui/badge'
import { CardContent } from '@/components/ui/card'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { ShowIf } from '@/components/utils/ShowIf'
import { tmdbMediaUrl } from '@/lib/tmdb/tmdb-media-url'

import type { WatchlistCard as WatchlistCardData } from '../types'

import { WatchlistVisibilityBadge } from '../../components/WatchlistVisibilityBadge'
import { formatWatchlistTitleCount } from '../../services/format-watchlist-title-count'
import { ChallengeCardProgress } from './ChallengeCardProgress'
import { WatchlistPosterStack } from './WatchlistPosterStack'

type WatchlistGridCardProps = {
  card: WatchlistCardData
}

export function WatchlistGridCard({ card }: WatchlistGridCardProps) {
  const isChallenge = card.challenge?.enabled === true
  const href = isChallenge
    ? `/dashboard/challenges/${card.slug}`
    : `/dashboard/watchlists/${card.slug}`

  return (
    <MediaBackdropCard backdropUrl={tmdbMediaUrl(card.coverPath, 'w780')}>
      <CardContent className="flex flex-col gap-3">
        <Item className="p-0">
          <ItemMedia>
            <WatchlistPosterStack previews={card.previews} />
          </ItemMedia>

          <ItemContent className="min-w-42">
            <Link className="w-fit" href={href}>
              <ItemTitle className="line-clamp-2">{card.name}</ItemTitle>
            </Link>
            <ShowIf condition={card.description != null}>
              <ItemDescription className="line-clamp-3 text-foreground">
                {card.description}
              </ItemDescription>
            </ShowIf>

            <div className="flex flex-wrap items-center gap-2">
              <WatchlistVisibilityBadge variant="default" visibility={card.visibility} />
              <Badge variant="secondary">{formatWatchlistTitleCount(card.titleCount)}</Badge>
            </div>
          </ItemContent>
        </Item>

        <ShowIf condition={isChallenge}>
          <ChallengeCardProgress card={card} />
        </ShowIf>
      </CardContent>
    </MediaBackdropCard>
  )
}
