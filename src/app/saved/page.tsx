import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Bookmark } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import ShortlistTracker, {type ShortlistItem} from '@/components/vendors/ShortlistTracker'
import PersonalSavedList, {type PersonalSavedItem} from '@/components/vendors/PersonalSavedList'

export const metadata={title:'Saved vendors'}
export default async function SavedPage() {
  const supabase=await createClient()
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)redirect('/auth/login?redirect=/saved')
  const {data:wedding,error:weddingError}=await supabase.from('weddings').select('id').limit(1).maybeSingle()
  const [personal,shared]=await Promise.all([
    supabase.from('saved_vendors')
      .select('vendor_id,vendor:vendors!saved_vendors_vendor_id_fkey(name,slug,city,pricing_range)')
      .eq('couple_id',user.id).order('created_at',{ascending:false}),
    wedding ? supabase.from('wedding_vendor_shortlist')
      .select('wedding_id,vendor_id,stage,quote_amount,notes,vendor:vendors!wedding_vendor_shortlist_vendor_id_fkey(name,slug,city,pricing_range)')
      .eq('wedding_id',wedding.id).order('created_at',{ascending:false}) : Promise.resolve({data:null,error:null}),
  ])
  return <><Navbar/><main className="flex-1 bg-ivory">
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <Link href="/dashboard" className="text-sm font-medium text-primary hover:underline">← Dashboard</Link>
      <h1 className="mt-3 flex items-center gap-2 font-[family-name:var(--font-heading)] text-3xl text-plum sm:text-4xl"><Bookmark className="h-7 w-7 text-primary"/>Saved vendors</h1>
      {weddingError && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-red-700">Could not verify the wedding. Please refresh.</p>}
      {wedding && <section className="mt-6">
        <h2 className="text-lg font-semibold text-plum">Wedding shortlist</h2>
        <p className="mb-5 mt-2 text-sm text-muted">Compare vendors and track your decisions, quotes and bookings together.</p>
        {shared.error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">Your wedding shortlist could not be loaded. Please refresh.</p> : <ShortlistTracker weddingId={wedding.id} initialItems={(shared.data??[]) as ShortlistItem[]}/>}
      </section>}
      <section className="mt-7">
        <h2 className="text-lg font-semibold text-plum">Personal saved vendors</h2>
        <p className="mb-4 mt-2 text-sm text-muted">These are private to your account. {wedding?'Add vendors to your shared wedding shortlist whenever you choose.':'No wedding setup is needed.'}</p>
        {personal.error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">Your saved vendors could not be loaded. Please refresh.</p> : <PersonalSavedList userId={user.id} weddingId={wedding?.id} initialItems={(personal.data??[]) as PersonalSavedItem[]}/>}
      </section>
      {!wedding && !weddingError && <Link href="/onboarding" className="mt-6 inline-flex rounded-xl border border-border-soft bg-white px-4 py-3 text-sm font-medium text-plum hover:border-primary/50">Start my wedding plan</Link>}
    </div>
  </main><Footer/></>
}
