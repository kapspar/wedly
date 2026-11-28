import type { Database, EventType } from '../types/database'

export type ItineraryEvent = Database['public']['Tables']['wedding_events']['Row']
export type ScheduleEntry = Pick<ItineraryEvent, 'event_type' | 'custom_label' | 'event_date' | 'event_time' | 'event_end_time' | 'venue_name'>
export type EventDraft = ScheduleEntry & Pick<ItineraryEvent, 'notes' | 'guest_visible'>
const dayMs = 86_400_000
const toronto = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Toronto' })

export const blankEvent: EventDraft = {
  event_type: 'other', custom_label: null, event_date: null, event_time: null,
  event_end_time: null, venue_name: null, notes: null, guest_visible: false,
}

export const ceremonyTemplates = {
  'tamil-hindu': {
    label: 'Tamil Hindu',
    entries: [
      ['home_ceremony', 'Optional pre-wedding family ceremony', -1],
      ['temple_ceremony', 'Tamil Hindu wedding ceremony', 0],
      ['reception', 'Wedding reception', 1],
    ],
  },
  'tamil-catholic': {
    label: 'Tamil Catholic',
    entries: [
      ['other', 'Church rehearsal', -1],
      ['church_ceremony', 'Tamil Catholic wedding liturgy', 0],
      ['reception', 'Wedding reception', 0],
    ],
  },
  interfaith: {
    label: 'Interfaith',
    entries: [
      ['other', 'Family welcome gathering', -1],
      ['other', 'Wedding ceremony or blessing', 0],
      ['other', 'Optional second ceremony', 0],
      ['reception', 'Wedding reception', 1],
    ],
  },
} as const satisfies Record<string, { label: string; entries: readonly (readonly [EventType, string, number])[] }>
export type TemplateKey = keyof typeof ceremonyTemplates

export function templateEvents(template: TemplateKey, weddingDate: string | null): EventDraft[] {
  return ceremonyTemplates[template].entries.map(([event_type, custom_label, offset]) => ({
    ...blankEvent, event_type, custom_label,
    event_date: weddingDate ? new Date(Date.parse(weddingDate + 'T00:00:00Z') + offset * dayMs).toISOString().slice(0, 10) : null,
  }))
}

export function groupItinerary<T extends ScheduleEntry>(events: readonly T[]) {
  const cmp = (a: string | null, b: string | null) => a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b)
  const ordered = [...events].sort((a, b) => cmp(a.event_date, b.event_date) || cmp(a.event_time, b.event_time))
  const groups = new Map<string | null, T[]>()
  for (const event of ordered) {
    const group = groups.get(event.event_date)
    if (group) group.push(event)
    else groups.set(event.event_date, [event])
  }
  return [...groups]
}

export function itineraryDate(date: string) {
  return new Intl.DateTimeFormat('en-CA', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'))
}

export function scheduleTime(start: string | null, end: string | null) {
  if (!start) return 'Time to be confirmed'
  const format = (value: string) => new Intl.DateTimeFormat('en-CA', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(new Date('2000-01-01T' + value.slice(0, 5) + ':00Z'))
  return end ? `${format(start)} to ${format(end)}${end.slice(0, 5) < start.slice(0, 5) ? ' (next day)' : ''}` : format(start)
}

export function countdownState(date: string, created: string, now: Date) {
  const localDay = (value: Date) => {
    const parts = Object.fromEntries(toronto.formatToParts(value).map(part => [part.type, part.value]))
    return Date.parse(`${parts.year}-${parts.month}-${parts.day}T00:00:00Z`)
  }
  const target = Date.parse(date + 'T00:00:00Z')
  const today = localDay(now)
  const start = localDay(new Date(created))
  const days = Math.round((target - today) / dayMs)
  const duration = Math.max(dayMs, target - start)
  const progress = Math.min(1, Math.max(0, 1 - (target - today) / duration))
  return { days, progress }
}

export const itinerarySharePath = '/itinerary/shared'
export const shareToken = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
