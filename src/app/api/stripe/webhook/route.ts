import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { billingAdmin, stripeTestConfig } from '@/lib/billing/stripe'
import {
  eventSubscriptionId, cancellationState,
  type StripeBillingEventObject, type StripeSubscriptionSnapshot,
} from '@/lib/billing/reconciliation'

export const runtime = 'nodejs'

type StripeEvent = {
  id: string
  type: string
  livemode: boolean
  created: number
  data: { object: StripeBillingEventObject }
}

function verifySignature(body: string, signatureHeader: string, secret: string) {
  const parts = signatureHeader.split(',').map(part => part.trim())
  const timestamp = parts.find(part => part.startsWith('t='))?.slice(2)
  const signatures = parts.filter(part => part.startsWith('v1=')).map(part => part.slice(3))
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
  const digest = createHmac('sha256', secret).update(timestamp + '.' + body).digest()
  return signatures.some(signature => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false
    const candidate = Buffer.from(signature, 'hex')
    return candidate.length === digest.length && timingSafeEqual(candidate, digest)
  })
}


export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret?.startsWith('whsec_')) return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 })
  const header = request.headers.get('stripe-signature') ?? ''
  const body = await request.text()
  if (Buffer.byteLength(body, 'utf8') > 1024 * 1024 || !verifySignature(body, header, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 })
  }

  let event: StripeEvent
  try { event = JSON.parse(body) as StripeEvent } catch { return NextResponse.json({ error: 'Invalid event' }, { status: 400 }) }
  if (!event || !/^evt_/.test(event.id) || !event.type || event.livemode !== false
    || !Number.isFinite(event.created) || event.created <= 0 || !event.data?.object) {
    return NextResponse.json({ error: 'Only valid Stripe test events are accepted' }, { status: 400 })
  }

  const subscriptionId = eventSubscriptionId(event.type, event.data.object)
  if (!subscriptionId) return NextResponse.json({ received: true, skipped: true })

  try {
    const admin = billingAdmin()
    // Read current state from Stripe, not an old event snapshot. Test-only
    // configuration continues to reject live keys and live events.
    const { secret: key, monthPrice, yearPrice } = stripeTestConfig()
    const result = await fetch('https://api.stripe.com/v1/subscriptions/' + encodeURIComponent(subscriptionId), {
      headers: { Authorization: 'Bearer ' + key },
      cache: 'no-store',
    })
    if (!result.ok) throw new Error('Stripe subscription retrieval failed')
    const subscription = await result.json() as StripeSubscriptionSnapshot
    if (subscription.id !== subscriptionId || subscription.livemode !== false) {
      throw new Error('Stripe subscription mode or ID mismatch')
    }
    const vendorId = subscription.metadata?.vendor_id
    const ownerId = subscription.metadata?.owner_id
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const price = subscription.items?.data?.[0]?.price?.id
    if (!vendorId || !ownerId || !uuid.test(vendorId) || !uuid.test(ownerId)
        || subscription.items?.data?.length !== 1 || (price !== monthPrice && price !== yearPrice)) {
      return NextResponse.json({ received: true, skipped: true })
    }
    const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id
    if (!customerId) throw new Error('Subscription missing Stripe customer')
    const { cancelAtPeriodEnd, currentPeriodEnd } = cancellationState(subscription)

    // The ledger and billing state commit together, serialized by listing.
    // A failed DB write rolls back the event so Stripe can safely retry.
    const {data: outcome, error} = await admin.rpc('reconcile_vendor_stripe_test_event', {
      p_event_id: event.id,
      p_event_created: new Date(event.created * 1000).toISOString(),
      p_vendor_id: vendorId,
      p_owner_id: ownerId,
      p_customer_id: customerId,
      p_subscription_id: subscription.id,
      p_price_id: price,
      p_interval: price === monthPrice ? 'month' : 'year',
      p_status: subscription.status,
      p_cancel: cancelAtPeriodEnd,
      p_period_end: currentPeriodEnd,
    })
    if (error) throw error
    return NextResponse.json({ received: true, duplicate: outcome === 'duplicate', skipped: outcome === 'skipped', stale: outcome === 'stale' })
  } catch (error) {
    // Never log payloads, customer identifiers, credentials or secret URLs.
    console.error('Stripe test webhook reconciliation failed', {
      code: error && typeof error === 'object' && 'code' in error ? error.code : undefined,
    })
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
