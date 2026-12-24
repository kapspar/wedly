import 'server-only'
import { billingAdmin, billingMode } from '@/lib/billing/stripe'
import { hasPaidPremiumPeriod } from './premium-period'

export type ListingEntitlements = {
  verified: boolean
  premiumPreview: boolean
  premiumAccess: boolean
  premium: boolean
}

/**
 * Only an approved/claimed listing can display Verified Business.
 * Paid badges are exclusive to live subscriptions.
 * All entitlements are computed on the server, never accepted from clients.
 */
export async function vendorEntitlements(vendors: Array<{
  id: string
  claimed_by?: string | null
  is_claimed?: boolean | null
}>) {
  const result = new Map<string, ListingEntitlements>()
  for (const vendor of vendors) {
    result.set(vendor.id, {
      verified: vendor.is_claimed === true && !!vendor.claimed_by,
      premiumPreview: false, premiumAccess:false, premium:false,
    })
  }

  const eligible = vendors.filter(vendor => result.get(vendor.id)?.verified)
  if (!eligible.length) return result
  const live=await billingMode().catch(()=>null)
  if(live===null) return result

  const { data, error } = await billingAdmin().from('vendor_subscriptions')
    .select('vendor_id,owner_id,status,stripe_subscription_id,current_period_end')
    .eq('livemode', live).in('vendor_id', eligible.map(vendor => vendor.id))
  if (error) {
    console.error('Could not resolve listing entitlements:', error.code)
    return result
  }

  const byId = new Map(eligible.map(vendor => [vendor.id, vendor]))
  const now = Date.now()
  for (const subscription of data ?? []) {
    const vendor = byId.get(subscription.vendor_id)
    if (vendor && vendor.claimed_by === subscription.owner_id &&
        hasPaidPremiumPeriod(subscription, now)) {
      result.set(vendor.id, { verified: true, premiumPreview: !live, premiumAccess:true, premium:live })
    }
  }
  return result
}
