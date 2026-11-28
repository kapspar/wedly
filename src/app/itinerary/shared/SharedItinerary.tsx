'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { shareToken, type ScheduleEntry } from '@/lib/weddings/itinerary'
import ItinerarySchedule from '@/components/weddings/ItinerarySchedule'

type Result = { state: 'loading' | 'missing' | 'error' } | { state: 'ready'; events: ScheduleEntry[] }

export default function SharedItinerary() {
  const [result, setResult] = useState<Result>({ state: 'loading' })
  useEffect(() => {
    let version = 0
    let active = true
    async function load() {
      const current = ++version
      const token = window.location.hash.slice(1)
      const update = (state: Result) => { if (active && version === current) setResult(state) }
      await Promise.resolve()
      if (!shareToken.test(token)) { update({ state: 'missing' }); return }
      update({ state: 'loading' })
      try {
        const { data, error } = await createClient().rpc('get_shared_itinerary', { p_token: token })
        if (error) { update({ state: 'error' }); return }
        update(Array.isArray(data) ? { state: 'ready', events: data as unknown as ScheduleEntry[] } : { state: 'missing' })
      } catch {
        update({ state: 'error' })
      }
    }
    void load()
    window.addEventListener('hashchange', load)
    window.addEventListener('pageshow', load)
    return () => {
      active = false
      window.removeEventListener('hashchange', load)
      window.removeEventListener('pageshow', load)
    }
  }, [])

  if (result.state === 'loading') return <p role="status" className="text-muted">Loading schedule…</p>
  if (result.state === 'missing') return <p className="text-muted">This schedule link is invalid, expired, or revoked. Ask the couple for an updated link.</p>
  if (result.state === 'error') return <p role="alert" className="text-red-700">Could not load this schedule. Please try again.</p>
  if (result.state !== 'ready') return null

  return <>
    {result.events.length > 0 && <button type="button" onClick={() => window.print()}
      className="mb-5 min-h-11 rounded-xl border border-border-soft bg-white px-4 text-sm font-semibold text-plum print:hidden">
      Print schedule
    </button>}
    <ItinerarySchedule events={result.events} />
  </>
}
