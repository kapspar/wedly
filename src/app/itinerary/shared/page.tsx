import type { Metadata } from 'next'
import SharedItinerary from './SharedItinerary'

export const metadata: Metadata = {
  title: 'Guest Wedding Schedule — PlanWedly',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function SharedItineraryPage() {
  return <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 print:max-w-none print:px-0 print:py-0">
    <p className="mb-2 text-sm font-semibold text-primary print:hidden">PlanWedly</p>
    <h1 className="mb-6 text-3xl text-plum print:text-black">Wedding schedule</h1>
    <SharedItinerary />
  </main>
}
