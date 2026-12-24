import 'server-only'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export type BillingInterval = 'month' | 'year'

import { livePlans, portal, product, site } from './live'

export async function billingMode() {
  const {data,error}=await billingAdmin().from('billing_runtime').select('livemode').single()
  if(error || typeof data?.livemode!=='boolean') throw new Error('Billing mode unavailable')
  return data.livemode as boolean
}

export function stripeConfig(live:boolean) {
  if(!live) return stripeTestConfig()
  const secret=process.env.STRIPE_LIVE_SECRET_KEY
  if(process.env.VERCEL_ENV!=='production' || !secret?.startsWith('rk_live_') ||
     process.env.STRIPE_LIVE_PRODUCT_ID!==product || process.env.STRIPE_LIVE_PORTAL_CONFIGURATION!==portal ||
     process.env.STRIPE_LIVE_PRICE_MONTHLY!==livePlans.month.price || process.env.STRIPE_LIVE_PRICE_YEARLY!==livePlans.year.price)
    throw new Error('Live billing unavailable')
  return {secret,monthPrice:livePlans.month.price,yearPrice:livePlans.year.price}
}

export function billingReady(live:boolean) {
  try { stripeConfig(live); return true } catch { return false }
}
export function checkoutReady(live:boolean) {
  const webhook=live ? process.env.STRIPE_LIVE_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET
  return billingReady(live) && !!webhook?.startsWith('whsec_') && (!live || process.env.STRIPE_LIVE_CHECKOUT_ENABLED==='true')
}

export async function stripeRead<T>(path:string,live:boolean):Promise<T> {
  const {secret}=stripeConfig(live)
  const response=await fetch('https://api.stripe.com/v1/'+path,{
    headers:{Authorization:'Bearer '+secret}, cache:'no-store',redirect:'error'
  })
  if(!response.ok) throw new Error('Stripe lookup failed')
  return response.json()
}

// Never put Stripe keys or service-role keys behind NEXT_PUBLIC_ variables.
export function stripeTestConfig() {
  const secret = process.env.STRIPE_SECRET_KEY
  const monthPrice = process.env.STRIPE_PRICE_MONTHLY
  const yearPrice = process.env.STRIPE_PRICE_YEARLY
  if (!secret?.startsWith('sk_test_') || !monthPrice?.startsWith('price_') || !yearPrice?.startsWith('price_')) {
    throw new Error('Stripe test mode is not configured. Check server-side Stripe keys and price IDs.')
  }
  return { secret, monthPrice, yearPrice }
}

export function billingAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Server-side billing database credentials are missing.')
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

export async function stripePost(path: string, form: URLSearchParams, live:boolean, idempotencyKey?: string) {
  const { secret } = stripeConfig(live)
  const response = await fetch('https://api.stripe.com/v1/' + path, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + secret,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: form.toString(),
    cache: 'no-store',
  })
  const data: unknown = await response.json()
  if (!response.ok) throw new Error('Stripe request failed.')
  return data as { id: string; url?: string; customer?: string }
}

export function validOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const expected = new URL(request.url).origin
  // Browsers send Origin for these POST requests. Restrict to same-origin.
  return origin === expected && (process.env.VERCEL_ENV !== 'production' || expected === site)
}

export function isPremium(status: string | null | undefined) {
  return status === 'active'
}
