import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { billingMode, billingAdmin, stripeConfig, validOrigin } from '@/lib/billing/stripe'
import { canManageRenewal, cancellationState, renewalUpdateForm, type StripeSubscriptionSnapshot } from '@/lib/billing/reconciliation'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  if (!validOrigin(request)) return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 })
  let input: { vendorId?: unknown; autoRenew?: unknown }
  try { input = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  if (!input || typeof input.vendorId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.vendorId)
      || typeof input.autoRenew !== 'boolean') {
    return NextResponse.json({ error: 'Invalid renewal request' }, { status: 400 })
  }
  const { vendorId, autoRenew } = input
  try {
    const live=await billingMode()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
    const { data: vendor } = await supabase.from('vendors').select('id')
      .eq('id', vendorId).eq('claimed_by', user.id).eq('is_claimed', true).maybeSingle()
    if (!vendor) return NextResponse.json({ error: 'Business ownership required' }, { status: 403 })

    const { data: record, error } = await billingAdmin().from('vendor_subscriptions')
      .select('stripe_customer_id,stripe_subscription_id').eq('vendor_id', vendorId).eq('owner_id', user.id).eq('livemode', live).maybeSingle()
    if (error) throw error
    if (!record?.stripe_customer_id || !record?.stripe_subscription_id)
      return NextResponse.json({ error: 'No subscription for this listing' }, { status: 404 })
    const config = stripeConfig(live)
    const expected = { livemode:live, subscriptionId: record.stripe_subscription_id, customerId: record.stripe_customer_id,
      vendorId, ownerId: user.id, priceIds: [config.monthPrice, config.yearPrice] }
    const url = 'https://api.stripe.com/v1/subscriptions/' + encodeURIComponent(expected.subscriptionId)
    const headers = { Authorization: 'Bearer ' + config.secret }
    const response = await fetch(url, {headers, cache: 'no-store'})
    if (!response.ok) throw new Error('Could not verify subscription')
    let subscription = await response.json() as StripeSubscriptionSnapshot
    if (!canManageRenewal(subscription, expected, Date.now()))
      return NextResponse.json({ error: 'Only an active subscription can change renewal. Open Manage billing for assistance.' }, { status: 409 })
    if (cancellationState(subscription).cancelAtPeriodEnd === autoRenew) {
      const updated = await fetch(url, { method: 'POST', headers: {...headers, 'Content-Type':'application/x-www-form-urlencoded'},
        body: renewalUpdateForm(autoRenew).toString(), cache: 'no-store' })
      if (!updated.ok) throw new Error('Could not change renewal')
      subscription = await updated.json() as StripeSubscriptionSnapshot
      if (!canManageRenewal(subscription, expected, Date.now())) throw new Error('Unexpected subscription response')
    }
    const state = cancellationState(subscription)
    if (state.cancelAtPeriodEnd === autoRenew)
      return NextResponse.json({error: 'Renewal could not be changed. Check your current settings in Manage billing.'}, {status:409})
    // Stripe's signed subscription.updated webhook persists the authoritative
    // state. Do not give billing write privileges to the browser.
    return NextResponse.json({autoRenew: !state.cancelAtPeriodEnd, periodEnd: state.currentPeriodEnd})
  } catch {
    console.error('Stripe renewal update failed')
    return NextResponse.json({error: 'Could not confirm renewal settings. Check Manage billing before retrying.'}, {status:503})
  }
}
