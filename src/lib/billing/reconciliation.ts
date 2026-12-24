export type StripeSubscriptionSnapshot = {
  id: string
  livemode?: boolean
  customer: string | { id: string }
  status: string
  cancel_at_period_end?: boolean
  cancel_at?: number | null
  current_period_end?: number | null
  metadata?: Record<string, string>
  items?: { data?: Array<{ price?: { id: string }; current_period_end?: number }> }
}

type StripeReference = string | { id?: string } | null
export type StripeBillingEventObject = {
  id?: string
  subscription?: StripeReference
  mode?: string
  payment_status?: string
  parent?: { subscription_details?: { subscription?: StripeReference } }
}
const subscriptionEvents = new Set([
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'customer.subscription.paused', 'customer.subscription.resumed'
])
const invoiceEvents = new Set(['invoice.paid', 'invoice.payment_failed'])
const checkoutEvents = new Set(['checkout.session.completed','checkout.session.async_payment_succeeded'])

export function eventSubscriptionId(type: string, object: StripeBillingEventObject | null | undefined): string | null {
  if (!object) return null
  let reference: StripeReference | undefined
  if (subscriptionEvents.has(type)) reference = object.id
  else if (invoiceEvents.has(type)) reference = object.parent?.subscription_details?.subscription ?? object.subscription
  else if (checkoutEvents.has(type) && object.mode === 'subscription' && object.payment_status === 'paid') reference = object.subscription
  const id = typeof reference === 'string' ? reference : reference?.id
  return typeof id === 'string' && /^sub_[A-Za-z0-9_]+$/.test(id) ? id : null
}

export function cancellationState(subscription: StripeSubscriptionSnapshot) {
  const end = subscription.items?.data?.[0]?.current_period_end ?? subscription.current_period_end
  const scheduled = subscription.cancel_at
  const validTime = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0
  const terminal = ['canceled', 'incomplete_expired'].includes(subscription.status)
  const cancelAtPeriodEnd = !terminal && (!!subscription.cancel_at_period_end || validTime(scheduled))
  // In newer Stripe API versions a scheduled cancellation may use cancel_at
  // rather than the older flag. Never grant access beyond the cancellation date.
  const paidEnd = validTime(end) ? (validTime(scheduled) && !terminal ? Math.min(end, scheduled) : end) : null
  return {
    cancelAtPeriodEnd,
    currentPeriodEnd: paidEnd === null ? null : new Date(paidEnd * 1000).toISOString(),
  }
}
