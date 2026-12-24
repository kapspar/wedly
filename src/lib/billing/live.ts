export const livePlans = {
  month: { price:'price_1Uq2tOFGyyNrV80bXyODHvTt', amount:2900 },
  year: { price:'price_1Uq2tNFGyyNrV80bAzuesApl', amount:29000 },
} as const
export const product = 'prod_VrmSWCIyYRpmYB'
export const portal = 'bpc_1Uq2gwFGyyNrV80bKrHjq4Ul'
export const site = 'https://www.planwedly.com'
export const termsVersion = 'premium-v1'

export function validLivePrice(price: { id?:string; active?:boolean; livemode?:boolean; currency?:string;
  unit_amount?:number; product?:string; recurring?:{interval?:string; interval_count?:number; trial_period_days?:number|null} },
  interval:keyof typeof livePlans) {
  return price.id===livePlans[interval].price && price.active===true && price.livemode===true &&
    price.currency==='cad' && price.unit_amount===livePlans[interval].amount && price.product===product &&
    price.recurring?.interval===interval && price.recurring.interval_count===1 && !price.recurring.trial_period_days
}

export function paidStatus(status:string, invoice?:{status?:string; amount_paid?:number;currency?:string}|null) {
  if(status!=='active') return status
  return invoice?.status==='paid' && invoice.currency==='cad' && (invoice.amount_paid??0)>0 ? 'active' : 'past_due'
}
