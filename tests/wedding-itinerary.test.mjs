import assert from 'node:assert/strict'
import test from 'node:test'
import { blankEvent, ceremonyTemplates, countdownState, groupItinerary, scheduleTime, templateEvents } from '../src/lib/weddings/itinerary.ts'

test('three ceremony templates add editable, private suggestions on relative days', () => {
  assert.deepEqual(Object.keys(ceremonyTemplates), ['tamil-hindu', 'tamil-catholic', 'interfaith'])
  const hindu = templateEvents('tamil-hindu', '2027-01-01')
  assert.deepEqual(hindu.map(event => event.event_date), ['2026-12-31', '2027-01-01', '2027-01-02'])
  assert.ok(hindu.every(event => !event.guest_visible && event.notes === null))
  assert.equal(templateEvents('tamil-catholic', '2027-01-01')[1].event_type, 'church_ceremony')
  assert.ok(templateEvents('interfaith', null).every(event => event.event_date === null))
})

test('itinerary sorts each day by start time and places undated events last', () => {
  const events = [
    { ...blankEvent, custom_label: 'Undated' },
    { ...blankEvent, event_date: '2027-01-02', event_time: '18:00:00', custom_label: 'Reception' },
    { ...blankEvent, event_date: '2027-01-01', custom_label: 'Time TBD' },
    { ...blankEvent, event_date: '2027-01-01', event_time: '10:00:00', custom_label: 'Ceremony' },
  ]
  assert.deepEqual(groupItinerary(events).map(([date, entries]) => [date, entries.map(event => event.custom_label)]),
    [['2027-01-01', ['Ceremony', 'Time TBD']], ['2027-01-02', ['Reception']], [null, ['Undated']]])
  assert.equal(events[0].custom_label, 'Undated')
  assert.match(scheduleTime('23:30:00', '01:00:00'), /next day/)
  assert.equal(scheduleTime(null, null), 'Time to be confirmed')
})

test('countdown progresses in local calendar days and meets at Toronto midnight', () => {
  const date = '2027-01-01'
  const created = '2026-12-22T17:00:00Z'
  assert.deepEqual(countdownState(date, created, new Date(created)), { days: 10, progress: 0 })
  assert.deepEqual(countdownState(date, created, new Date('2026-12-27T17:00:00Z')), { days: 5, progress: 0.5 })
  assert.equal(countdownState(date, created, new Date('2027-01-01T04:59:59Z')).days, 1)
  assert.deepEqual(countdownState(date, created, new Date('2027-01-01T05:00:00Z')), { days: 0, progress: 1 })
  assert.equal(countdownState(date, created, new Date('2027-01-03T05:00:00Z')).progress, 1)
})
