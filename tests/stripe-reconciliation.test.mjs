import test from 'node:test'
import assert from 'node:assert/strict'
import { eventSubscriptionId, cancellationState, canManageRenewal, renewalUpdateForm } from '../src/lib/billing/reconciliation.ts'
const sub = {id:'sub_qa', customer:'cus_qa', status:'active', items:{data:[{current_period_end:2000000000}]}}
test('recognizes only subscription lifecycle event references',()=>{
  assert.equal(eventSubscriptionId('customer.subscription.updated',{id:'sub_qa'}),'sub_qa')
  assert.equal(eventSubscriptionId('invoice.paid',{parent:{subscription_details:{subscription:'sub_qa'}}}),'sub_qa')
  assert.equal(eventSubscriptionId('invoice.payment_failed',{subscription:{id:'sub_qa'}}),'sub_qa')
  assert.equal(eventSubscriptionId('checkout.session.completed',{mode:'subscription',payment_status:'unpaid',subscription:'sub_qa'}),null)
  assert.equal(eventSubscriptionId('checkout.session.async_payment_succeeded',{mode:'subscription',payment_status:'paid',subscription:'sub_qa'}),'sub_qa')
  assert.equal(eventSubscriptionId('charge.succeeded',{id:'ch_qa'}),null)
  assert.equal(eventSubscriptionId('customer.subscription.updated',{id:'sub_bad/path'}),null)
})
test('new Stripe cancel_at maps to scheduled cancellation and caps paid-through access',()=>{
  const scheduled=cancellationState({...sub,cancel_at_period_end:false,cancel_at:1999990000})
  assert.equal(scheduled.cancelAtPeriodEnd,true)
  assert.equal(scheduled.currentPeriodEnd,new Date(1999990000*1000).toISOString())
  assert.equal(cancellationState({...sub,cancel_at:null}).cancelAtPeriodEnd,false)
  assert.equal(cancellationState({...sub,cancel_at_period_end:true}).cancelAtPeriodEnd,true)
  assert.equal(cancellationState({...sub,status:'canceled',cancel_at:1999990000}).cancelAtPeriodEnd,false)
})
test('legacy subscription period fallback and missing period fail closed',()=>{
  assert.equal(cancellationState({id:'sub_qa',customer:'cus_qa',status:'active',current_period_end:2000000000}).currentPeriodEnd,new Date(2000000000*1000).toISOString())
  assert.equal(cancellationState({id:'sub_qa',customer:'cus_qa',status:'active'}).currentPeriodEnd,null)
})

test('renewal changes require matching owner, customer, vendor, approved price, mode, and paid period',()=>{
  const target={subscriptionId:'sub_qa',customerId:'cus_qa',vendorId:'vendor_qa',ownerId:'owner_qa',priceIds:['price_month','price_year']}
  const snapshot={...sub,livemode:false,metadata:{vendor_id:'vendor_qa',owner_id:'owner_qa'},items:{data:[{price:{id:'price_month'},current_period_end:2000000000}]}}
  assert.equal(canManageRenewal(snapshot,target,1999999000000),true)
  for(const altered of [{livemode:true},{customer:'cus_other'},{id:'sub_other'},{metadata:{vendor_id:'vendor_other',owner_id:'owner_qa'}},{metadata:{vendor_id:'vendor_qa',owner_id:'owner_other'}},{status:'canceled'},{items:{data:[{price:{id:'price_other'},current_period_end:2000000000}]}}]){
    assert.equal(canManageRenewal({...snapshot,...altered},target,1999999000000),false)
  }
  assert.equal(canManageRenewal(snapshot,target,2000000000000),false)
})
test('renewal on and off are explicit, repeatable, and never alter price or invoice immediately',()=>{
  assert.deepEqual(Object.fromEntries(renewalUpdateForm(false)),{cancel_at_period_end:'true',proration_behavior:'none'})
  assert.deepEqual(Object.fromEntries(renewalUpdateForm(true)),{cancel_at_period_end:'false',proration_behavior:'none'})
})
