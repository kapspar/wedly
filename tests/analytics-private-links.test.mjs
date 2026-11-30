import assert from 'node:assert/strict'
import test from 'node:test'
import { analyticsUrl, isPrivateAnalyticsPath } from '../src/lib/analytics/private-links.ts'

test('excludes invite and sharing routes and their nested paths from analytics', () => {
  for (const path of ['/itinerary/shared/', '/plans/shared/fixture', '/rsvp/fixture', '/wedding/join']) {
    assert.equal(isPrivateAnalyticsPath(path), true)
    assert.equal(analyticsUrl('https://www.planwedly.com' + path + '?token=fixture#fixture'), undefined)
  }
  assert.equal(isPrivateAnalyticsPath('/plans'), false)
  assert.equal(isPrivateAnalyticsPath('/rsvp-guide'), false)
})

test('removes query strings and fragments from ordinary analytics URLs', () => {
  assert.equal(analyticsUrl('https://www.planwedly.com/vendors?q=search#results'), 'https://www.planwedly.com/vendors')
  assert.equal(analyticsUrl('invalid url'), undefined)
})
