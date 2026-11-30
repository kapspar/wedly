export function hasPaidPremiumPeriod(subscription: {
  status: string
  stripe_subscription_id: string | null
  current_period_end: string | null
}, now: number): boolean {
  return subscription.status === 'active' &&
    Boolean(subscription.stripe_subscription_id) &&
    subscription.current_period_end !== null &&
    Date.parse(subscription.current_period_end) > now
}
