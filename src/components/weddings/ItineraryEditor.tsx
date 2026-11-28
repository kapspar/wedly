'use client'

import { useRef, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import { EVENT_TYPES } from '@/lib/constants'
import {
  blankEvent, ceremonyTemplates, groupItinerary, itineraryDate, itinerarySharePath, scheduleTime, templateEvents,
  type EventDraft, type ItineraryEvent, type TemplateKey,
} from '@/lib/weddings/itinerary'
import ItinerarySchedule, { eventLabel } from './ItinerarySchedule'

const input = 'min-h-11 w-full min-w-0 rounded-xl border border-border-soft bg-white px-3 py-2 text-base text-ink'
const action = 'inline-flex min-h-11 items-center justify-center rounded-xl bg-plum px-4 text-sm font-semibold text-white disabled:opacity-50'
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-border-soft bg-white px-4 text-sm font-medium text-plum disabled:opacity-50'

function EventForm({ event, save, remove, cancel, working }: {
  event: EventDraft
  save: (draft: EventDraft) => Promise<void>
  remove?: () => Promise<void>
  cancel?: () => void
  working: boolean
}) {
  const [draft, setDraft] = useState(event)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => setDraft(previous => ({ ...previous, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving || working) return
    setSaving(true)
    setError('')
    try {
      await save({
        event_type: draft.event_type,
        custom_label: draft.custom_label?.trim() || null,
        event_date: draft.event_date,
        event_time: draft.event_time,
        event_end_time: draft.event_time ? draft.event_end_time : null,
        venue_name: draft.venue_name?.trim() || null,
        notes: draft.notes?.trim() || null,
        guest_visible: draft.guest_visible,
      })
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The event could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteEvent() {
    if (!remove || saving || working || !window.confirm('Delete this event? Linked guest invitations for this event will also be removed.')) return
    setSaving(true)
    setError('')
    try {
      await remove()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The event could not be removed.')
    } finally {
      setSaving(false)
    }
  }

  return <form onSubmit={submit}>
    <fieldset disabled={saving || working} className="min-w-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="min-w-0 space-y-1 text-sm font-medium text-plum">Event type
          <select className={input} value={draft.event_type} onChange={e => set('event_type', e.target.value as EventDraft['event_type'])}>
            {EVENT_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium text-plum">Event name
          <input className={input} maxLength={160} required={draft.event_type === 'other'} value={draft.custom_label ?? ''}
            onChange={e => set('custom_label', e.target.value)} placeholder="Optional for named event types" />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium text-plum">Date
          <input className={input} type="date" value={draft.event_date ?? ''} onChange={e => set('event_date', e.target.value || null)} />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium text-plum">Location or venue
          <input className={input} maxLength={250} value={draft.venue_name ?? ''} onChange={e => set('venue_name', e.target.value)} />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium text-plum">Start time
          <input className={input} type="time" step={1} value={draft.event_time ?? ''} onChange={e => set('event_time', e.target.value || null)} />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium text-plum">End time
          <input className={input} type="time" step={1} disabled={!draft.event_time} value={draft.event_time ? draft.event_end_time ?? '' : ''}
            onChange={e => set('event_end_time', e.target.value || null)} />
        </label>
      </div>
      <label className="block space-y-1 text-sm font-medium text-plum">Private notes
        <textarea className={input} rows={3} maxLength={2500} value={draft.notes ?? ''} onChange={e => set('notes', e.target.value)} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={draft.guest_visible} onChange={e => set('guest_visible', e.target.checked)} />
        Include this event on the guest link
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={action} type="submit">{saving ? 'Saving…' : 'Save event'}</button>
        {cancel && <button className={secondary} type="button" onClick={cancel}>Cancel</button>}
        {remove && <button className={secondary} type="button" onClick={() => void deleteEvent()}>Delete event</button>}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </fieldset>
  </form>
}

export default function ItineraryEditor({ weddingId, weddingDate, initialEvents, initialToken, canShare }: {
  weddingId: string
  weddingDate: string | null
  initialEvents: ItineraryEvent[]
  initialToken: string | null
  canShare: boolean
}) {
  const [events, setEvents] = useState(initialEvents)
  const [adding, setAdding] = useState(false)
  const [template, setTemplate] = useState<TemplateKey>('tamil-hindu')
  const [token, setToken] = useState(initialToken)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null)

  const nextOrder = () => Math.max(-1, ...events.map(event => event.sort_order)) + 1
  const suggestions = templateEvents(template, weddingDate).filter(candidate => !events.some(event =>
    event.event_date === candidate.event_date && eventLabel(event).trim().toLowerCase() === eventLabel(candidate).trim().toLowerCase()))
  const guestCount = events.filter(event => event.guest_visible).length

  async function mutate(work: () => Promise<void>) {
    if (locked.current) throw new Error('An update is in progress. Try again in a moment.')
    locked.current = true
    setBusy(true)
    setNotice(null)
    try {
      await work()
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  async function run(work: () => Promise<void>) {
    try {
      await mutate(work)
    } catch (error) {
      setNotice({ error: true, text: error instanceof Error ? error.message : 'That change could not be saved. Try again.' })
    }
  }

  async function reload() {
    const db = createClient()
    const { data, error } = await db.from('wedding_events').select('*').eq('wedding_id', weddingId).order('sort_order').order('id')
    if (error) throw new Error('Could not refresh the itinerary.')
    const { data: link, error: linkError } = await db.rpc('get_itinerary_link', { p_wedding: weddingId })
    if (linkError) throw new Error('Could not refresh the guest link.')
    setToken(link)
    setEvents(data)
    setNotice({ text: 'Itinerary refreshed.' })
  }

  async function add(draft: EventDraft) {
    const payload = { ...draft, id: crypto.randomUUID(), wedding_id: weddingId, sort_order: nextOrder() }
    const { data, error } = await createClient().from('wedding_events').insert(payload).select().single()
    if (error || !data) throw new Error('Could not add this event.')
    setEvents(previous => [...previous, data])
    setAdding(false)
    setNotice({ text: 'Event added.' })
  }

  async function update(event: ItineraryEvent, draft: EventDraft) {
    const { data, error } = await createClient().from('wedding_events').update(draft)
      .eq('id', event.id).eq('wedding_id', weddingId).eq('itinerary_revision', event.itinerary_revision).select().maybeSingle()
    if (error) throw new Error('Could not save this event.')
    if (!data) throw new Error('This event changed in another session. Refresh events before editing it again.')
    setEvents(previous => previous.map(current => current.id === data.id ? data : current))
    setNotice({ text: 'Event saved.' })
  }

  async function remove(event: ItineraryEvent) {
    const { data, error } = await createClient().from('wedding_events').delete()
      .eq('id', event.id).eq('wedding_id', weddingId).eq('itinerary_revision', event.itinerary_revision).select('id').maybeSingle()
    if (error) throw new Error('Could not remove this event.')
    if (!data) throw new Error('This event changed in another session. Refresh events before deleting it.')
    setEvents(previous => previous.filter(current => current.id !== event.id))
    setNotice({ text: 'Event removed.' })
  }

  async function applyTemplate() {
    if (!suggestions.length) return
    const base = nextOrder()
    const rows = suggestions.map((draft, i) => ({ ...draft, wedding_id: weddingId, sort_order: base + i }))
    const { data, error } = await createClient().from('wedding_events').insert(rows).select()
    if (error) throw new Error('Could not add the template events.')
    setEvents(previous => [...previous, ...data])
    setNotice({ text: 'Template events added. You can edit or remove each one.' })
  }

  async function changeLink(revoke: boolean) {
    const db = createClient()
    if (revoke) {
      const { data, error } = await db.rpc('revoke_itinerary_link', { p_wedding: weddingId })
      if (error || !data) throw new Error('Could not revoke the guest link.')
      setToken(null)
      setNotice({ text: 'Guest link revoked.' })
    } else {
      const { data, error } = await db.rpc('create_itinerary_link', { p_wedding: weddingId })
      if (error || !data) throw new Error('Could not create a guest link.')
      setToken(data)
      setNotice({ text: 'Guest link created.' })
    }
  }

  const publicPath = token ? `${itinerarySharePath}#${token}` : null

  return <>
    <div className="space-y-6 print:hidden">
      <div className="flex flex-wrap gap-2">
        <button className={action} type="button" onClick={() => setAdding(true)} disabled={adding || busy}>Add event</button>
        <button className={secondary} type="button" onClick={() => void run(reload)} disabled={busy}>Refresh events</button>
        <button className={secondary} type="button" onClick={() => window.print()} disabled={!events.length}>Print private itinerary</button>
      </div>
      {notice && <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'text-sm text-red-700' : 'text-sm text-plum'}>{notice.text}</p>}
      {adding && <section className="space-y-4 rounded-2xl border border-border-soft bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-plum">New event</h2>
        <EventForm event={{ ...blankEvent, event_date: weddingDate }} working={busy} save={draft => mutate(() => add(draft))} cancel={() => setAdding(false)} />
      </section>}
      {!events.length && <p className="rounded-xl bg-white p-4 text-sm text-muted">Add an event or start with a ceremony template.</p>}
      {groupItinerary(events).map(([date, day]) => <section key={date ?? 'unscheduled'} className="space-y-2">
        <h2 className="text-lg font-semibold text-plum">{date ? itineraryDate(date) : 'Date to be confirmed'}</h2>
        {day.map(event => (
          <details key={event.id} className="rounded-2xl border border-border-soft bg-white [overflow-wrap:anywhere]">
            <summary className="cursor-pointer p-4">
              <span className="ml-2 font-semibold text-ink">{eventLabel(event)}</span>
              {event.guest_visible && <span className="ml-2 text-xs font-medium text-primary">Guest schedule</span>}
              <span className="mt-1 block text-sm text-muted">{scheduleTime(event.event_time, event.event_end_time)}{event.venue_name && ` · ${event.venue_name}`}</span>
            </summary>
            <div className="border-t border-border-soft p-4 sm:p-6">
              <EventForm key={event.itinerary_revision} event={event} working={busy} save={draft => mutate(() => update(event, draft))} remove={() => mutate(() => remove(event))} />
            </div>
          </details>
        ))}
      </section>)}

      <section className="space-y-3 rounded-2xl border border-border-soft bg-white p-4 sm:p-6" aria-labelledby="template-heading">
        <h2 id="template-heading" className="text-lg font-semibold text-plum">Ceremony templates</h2>
        <p className="text-sm text-muted">These suggested events are editable. Adjust the dates, order, and rituals to suit your families and officiants.</p>
        <label className="block space-y-1 text-sm font-medium text-plum">Wedding tradition
          <select className={input} value={template} onChange={e => setTemplate(e.target.value as TemplateKey)}>
            {Object.entries(ceremonyTemplates).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
        </label>
        {suggestions.length > 0 ? <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          {suggestions.map(event => <li key={event.custom_label}>{event.custom_label}</li>)}
        </ul> : <p className="text-sm text-muted">These suggestions are already in your itinerary.</p>}
        <button className={secondary} type="button" onClick={() => void run(applyTemplate)} disabled={busy || !suggestions.length}>Add suggested events</button>
      </section>

      <section className="space-y-3 rounded-2xl border border-border-soft bg-white p-4 sm:p-6" aria-labelledby="sharing-heading">
        <h2 id="sharing-heading" className="text-lg font-semibold text-plum">Guest schedule link</h2>
        <p className="text-sm text-muted">Anyone with the link can see the titles, dates, times, and locations of selected events. Notes stay private. Links expire after 30 days.</p>
        <p className="text-sm text-plum">{guestCount} {guestCount === 1 ? 'event selected' : 'events selected'} for guests</p>
        {publicPath && <div className="flex flex-wrap gap-2">
          <a className={secondary} href={publicPath} target="_blank" rel="noreferrer">Open guest schedule</a>
          <button className={secondary} type="button" disabled={busy} onClick={() => void run(async () => {
            await navigator.clipboard.writeText(new URL(publicPath, window.location.origin).href)
            setNotice({ text: 'Guest link copied.' })
          })}>Copy link</button>
          {canShare && <button className={secondary} type="button" disabled={busy} onClick={() => void run(() => changeLink(true))}>Revoke link</button>}
        </div>}
        {!publicPath && canShare && <button className={action} type="button" disabled={busy || !guestCount}
          onClick={() => void run(() => changeLink(false))}>Create guest link</button>}
        {!canShare && <p className="text-sm text-muted">The wedding owner manages the link. Both partners can choose which events appear on it.</p>}
      </section>
    </div>
    <div className="hidden print:block">
      <h1 className="mb-6 text-2xl font-semibold text-black">Wedding itinerary</h1>
      <ItinerarySchedule events={events} withNotes />
    </div>
  </>
}
