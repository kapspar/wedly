import { NextResponse } from 'next/server'
import { billingAdmin, stripeRead, stripeConfig } from '@/lib/billing/stripe'
import {
  eventSubscriptionId, cancellationState,
  type StripeBillingEventObject, type StripeSubscriptionSnapshot,
} from '@/lib/billing/reconciliation'

import { verifySignature } from './signature'
import { paidStatus } from './live'

const riskTypes = new Set(['charge.dispute.created','charge.refunded','radar.early_fraud_warning.created'])
async function recordRisk(event:StripeEvent) {
  const object=event.data.object as {id?:string; payment_intent?:string; charge?:string}
  if(!object.id) throw new Error('Missing risk reference')
  let intent=object.payment_intent
  if(!intent && object.charge) {
    const charge=await stripeRead<{payment_intent?:string}>('charges/'+encodeURIComponent(object.charge),event.livemode)
    intent=charge.payment_intent
  }
  const ids=new Set<string>()
  if(intent) {
    const params=new URLSearchParams({'payment[type]':'payment_intent','payment[payment_intent]':intent,status:'paid',limit:'100','expand[]':'data.invoice'})
    const payments=await stripeRead<{data:{id:string;invoice:StripeBillingEventObject}[];has_more:boolean}>('invoice_payments?'+params,event.livemode)
    for(const row of payments.data) {
      const id=eventSubscriptionId('invoice.paid',row.invoice)
      if(id) ids.add(id)
    }
    if(payments.has_more) throw new Error('Risk mapping requires review')
  }
  const {error}=await billingAdmin().from('stripe_risk_reviews').upsert({
    event_id:event.id,livemode:event.livemode,event_type:event.type,resource_id:object.id,subscription_ids:[...ids]
  },{onConflict:'event_id,livemode',ignoreDuplicates:true})
  if(error) throw error
  console.warn('Stripe billing risk event requires review',event.type)
}

type StripeEvent = {
  id: string
  type: string
  livemode: boolean
  created: number
  data: { object: StripeBillingEventObject }
}

export async function handleStripe(request: Request, live:boolean) {
  if(live && process.env.VERCEL_ENV!=='production') return NextResponse.json({error:'Unavailable'},{status:503})
  const secret = live ? process.env.STRIPE_LIVE_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET
  if (!secret?.startsWith('whsec_')) return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 })
  const header = request.headers.get('stripe-signature') ?? ''
  const body = await request.text()
  if (Buffer.byteLength(body, 'utf8') > 1024 * 1024 || !verifySignature(body, header, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 })
  }

  let event: StripeEvent
  try { event = JSON.parse(body) as StripeEvent } catch { return NextResponse.json({ error: 'Invalid event' }, { status: 400 }) }
  if (!event || !/^evt_/.test(event.id) || !event.type || event.livemode !== live
    || !Number.isFinite(event.created) || event.created <= 0 || !event.data?.object) {
    return NextResponse.json({ error: 'Invalid event or billing mode' }, { status: 400 })
  }

  try {
    const admin=billingAdmin()
    if(riskTypes.has(event.type)) {
      await recordRisk(event)
      return NextResponse.json({received:true})
    }
    const release=async()=>{
      const session=event.data.object.id
      if(!session?.startsWith(live?'cs_live_':'cs_test_')) return
      const {error}=await admin.from('vendor_checkout_reservations').delete()
        .eq('livemode',live).eq('stripe_session_id',session)
      if(error) throw error
    }
    if(event.type==='checkout.session.expired') {
      await release()
      return NextResponse.json({received:true})
    }
    const subscriptionId=eventSubscriptionId(event.type,event.data.object)
    if(!subscriptionId) return NextResponse.json({received:true,skipped:true})
    const {monthPrice,yearPrice}=stripeConfig(live)
    const subscription=await stripeRead<StripeSubscriptionSnapshot>('subscriptions/'+encodeURIComponent(subscriptionId)+'?expand[]=latest_invoice',live)
    if (subscription.id !== subscriptionId || subscription.livemode !== live) {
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
    const {data: outcome, error} = await admin.rpc(live?'reconcile_vendor_stripe_live_event':'reconcile_vendor_stripe_test_event', {
      p_event_id: event.id,
      p_event_created: new Date(event.created * 1000).toISOString(),
      p_vendor_id: vendorId,
      p_owner_id: ownerId,
      p_customer_id: customerId,
      p_subscription_id: subscription.id,
      p_price_id: price,
      p_interval: price === monthPrice ? 'month' : 'year',
      p_status: live ? paidStatus(subscription.status,subscription.latest_invoice) : subscription.status,
      p_cancel: cancelAtPeriodEnd,
      p_period_end: currentPeriodEnd,
    })
    if (error) throw error
    if(event.type.startsWith('checkout.session.') && ['applied','duplicate','stale'].includes(outcome)) await release()
    return NextResponse.json({ received: true, duplicate: outcome === 'duplicate', skipped: outcome === 'skipped', stale: outcome === 'stale' })
  } catch (error) {
    // Never log payloads, customer identifiers, credentials or secret URLs.
    console.error('Stripe webhook reconciliation failed', {
      code: error && typeof error === 'object' && 'code' in error ? error.code : undefined,
    })
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
