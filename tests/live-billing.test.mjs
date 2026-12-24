import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { validLivePrice, paidStatus, livePlans, product } from '../src/lib/billing/live.ts'
import { verifySignature } from '../src/lib/billing/signature.ts'
import { canManageRenewal, eventSubscriptionId } from '../src/lib/billing/reconciliation.ts'
for(const [interval,plan] of Object.entries(livePlans)) test('validate CAD '+interval+' recurring price',()=>{
  const price={id:plan.price,active:true,livemode:true,currency:'cad',unit_amount:interval==='month'?2900:29000,
    product,recurring:{interval,interval_count:1}}
  assert.equal(validLivePrice(price,interval),true)
  for(const change of [{id:'wrong'},{livemode:false},{currency:'usd'},{active:false},{unit_amount:1},{product:'other'},
    {recurring:{...price.recurring,interval_count:2}},{recurring:{...price.recurring,trial_period_days:1}}])
    assert.equal(validLivePrice({...price,...change},interval),false)
})
test('payment proof is required for active access',()=>{
  const paid={amount_paid:2900,status:'paid',currency:'cad'}
  assert.equal(paidStatus('active',paid),'active')
  for(const invoice of [null,{...paid,status:'open'},{...paid,amount_paid:0},{...paid,currency:'usd'}])
    assert.equal(paidStatus('active',invoice),'past_due')
  for(const status of ['past_due','canceled','unpaid','paused']) assert.equal(paidStatus(status,paid),status)
  assert.equal(eventSubscriptionId('checkout.session.async_payment_failed',{subscription:'sub_a',mode:'subscription'}),'sub_a')
})
test('signature covers raw body and current time with separate secrets',()=>{
  const body='{"livemode":true}', t=Math.floor(Date.now()/1000)
  const sign=time=>'t='+time+',v1='+createHmac('sha256','fixture').update(time+'.'+body).digest('hex')
  assert.equal(verifySignature(body,sign(t),'fixture'),true)
  assert.equal(verifySignature(body+' ',sign(t),'fixture'),false)
  assert.equal(verifySignature(body,sign(t),'other'),false)
  assert.equal(verifySignature(body,sign(t-400),'fixture'),false)
})
test('live renewal rejects sandbox records',()=>{
  const sub={livemode:true,id:'sub_a',customer:'cus_a',status:'active',metadata:{owner_id:'o',vendor_id:'v'},
    items:{data:[{price:{id:'price_a'},current_period_end:2000000000}]}}
  const expected={livemode:true,subscriptionId:'sub_a',customerId:'cus_a',ownerId:'o',vendorId:'v',priceIds:['price_a']}
  assert.equal(canManageRenewal(sub,expected,1000),true)
  assert.equal(canManageRenewal({...sub,livemode:false},expected,1000),false)
})
