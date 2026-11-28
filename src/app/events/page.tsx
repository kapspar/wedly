import Link from 'next/link'
import { redirect } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import ItineraryEditor from '@/components/weddings/ItineraryEditor'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Wedding Itinerary — PlanWedly' }

export default async function EventsPage() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/auth/login?redirect=/events')

  const { data: wedding, error: weddingError } = await db.from('weddings')
    .select('id,wedding_date,couple_id').order('created_at').limit(1).maybeSingle()
  if (!wedding && !weddingError) redirect('/onboarding')

  const [events, link] = wedding ? await Promise.all([
    db.from('wedding_events').select('*').eq('wedding_id', wedding.id).order('sort_order').order('id'),
    db.rpc('get_itinerary_link', { p_wedding: wedding.id }),
  ]) : [null, null]

  return <>
    <div className="print:hidden"><Navbar /></div>
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10 print:max-w-none print:px-0 print:py-0">
      <header className="mb-6 print:hidden">
        <Link href="/dashboard" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">← Dashboard</Link>
        <h1 className="text-3xl text-plum sm:text-4xl">Wedding itinerary</h1>
        <p className="mt-2 text-sm text-muted">Plan your wedding across several days. Both partners can edit the same schedule.</p>
      </header>
      {wedding && events?.data && !link?.error
        ? <ItineraryEditor weddingId={wedding.id} weddingDate={wedding.wedding_date}
          canShare={wedding.couple_id === user.id} initialEvents={events.data} initialToken={link?.data ?? null} />
        : <p role="alert" className="text-sm text-red-700">Could not load the itinerary. Please refresh.</p>}
    </main>
    <div className="print:hidden"><Footer /></div>
  </>
}
