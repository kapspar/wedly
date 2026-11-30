import assert from 'node:assert/strict'
import test from 'node:test'
import { hasPaidPremiumPeriod } from '../src/lib/vendors/premium-period.ts'

test('Premium requires an active Stripe subscription with time left in the paid period', () => {
  const now = Date.parse('2026-11-30T18:00:00Z')
  const active = { status: 'active', stripe_subscription_id: 'sub_fixture', current_period_end: '2026-12-01T00:00:00Z' }
  assert.equal(hasPaidPremiumPeriod(active, now), true)
  for (const status of ['canceled', 'past_due', 'unpaid', 'incomplete_expired']) {
    assert.equal(hasPaidPremiumPeriod({ ...active, status }, now), false)
  }
  for (const current_period_end of [null, 'invalid', '2026-11-30T18:00:00Z', '2026-11-29T00:00:00Z']) {
    assert.equal(hasPaidPremiumPeriod({ ...active, current_period_end }, now), false)
  }
  assert.equal(hasPaidPremiumPeriod({ ...active, stripe_subscription_id: null }, now), false)
})
