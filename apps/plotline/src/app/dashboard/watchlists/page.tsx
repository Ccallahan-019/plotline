import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

import { PageHeading } from '@/components/pages/PageHeading'
import { NewWatchlistButton } from '@/features/watchlists/cards/components/NewWatchlistButton'
import { WatchlistsGrid } from '@/features/watchlists/cards/components/WatchlistsGrid'
import { getInitialWatchlistCards } from '@/features/watchlists/cards/services/get-initial-watchlist-cards'

export const metadata = {
  title: 'My Watchlists',
}

export default async function WatchlistsPage() {
  const { userId } = await auth()

  if (!userId) {
    redirect('/sign-in')
  }

  const { initialError, initialWatchlistCards } = await getInitialWatchlistCards(userId, 'list')

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        description="Organize movies and shows into lists you want to watch, revisit, or finish."
        title="My Watchlists"
      >
        <NewWatchlistButton />
      </PageHeading>

      <WatchlistsGrid
        filter="list"
        initialData={initialWatchlistCards}
        initialError={initialError}
      />
    </div>
  )
}
