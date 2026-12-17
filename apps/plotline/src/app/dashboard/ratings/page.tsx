import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

import { MyRatingsPage } from '@/features/reviews/components/ratings/MyRatingsPage'
import { getInitialRatings } from '@/features/reviews/services/get-initial-ratings'

export const metadata = {
  title: 'My Ratings',
}

export default async function DashboardRatingsPage() {
  const { userId } = await auth()

  if (!userId) {
    redirect('/sign-in')
  }

  const { initialReviews, initialSummary } = await getInitialRatings(userId)

  return <MyRatingsPage initialReviews={initialReviews} initialSummary={initialSummary} />
}
