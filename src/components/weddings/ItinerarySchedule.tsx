import { EVENT_TYPES } from '@/lib/constants'
import { groupItinerary, itineraryDate, scheduleTime, type ScheduleEntry } from '@/lib/weddings/itinerary'

export function eventLabel(event: ScheduleEntry) {
  return event.custom_label || EVENT_TYPES.find(type => type.value === event.event_type)?.label || 'Wedding event'
}

export default function ItinerarySchedule({ events, withNotes = false }: {
  events: (ScheduleEntry & { notes?: string | null })[]
  withNotes?: boolean
}) {
  if (!events.length) return <p className="text-sm text-muted">No events to show yet.</p>

  return <div className="space-y-6 [overflow-wrap:anywhere]">
    {groupItinerary(events).map(([date, entries]) => (
      <section key={date ?? 'unscheduled'}>
        <h2 className="mb-2 border-b border-border-soft pb-2 text-lg font-semibold text-plum print:text-black">
          {date ? itineraryDate(date) : 'Date to be confirmed'}
        </h2>
        <ol className="divide-y divide-border-soft">
          {entries.map((event, index) => (
            <li key={index} className="grid gap-1 py-3 text-sm sm:grid-cols-[12rem_1fr] sm:gap-3 print:break-inside-avoid print:grid-cols-[10rem_1fr]">
              <p className="font-medium text-plum print:text-black">{scheduleTime(event.event_time, event.event_end_time)}</p>
              <div>
                <p className="font-semibold text-ink print:text-black">{eventLabel(event)}</p>
                {event.venue_name && <p className="whitespace-pre-line text-muted print:text-black">{event.venue_name}</p>}
                {withNotes && event.notes && <p className="mt-1 whitespace-pre-line text-muted print:text-black">{event.notes}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>
    ))}
  </div>
}
