import assert from 'node:assert/strict'
import test from 'node:test'
import { sharedPlanReturnPath, planLoginHref, safeRedirect } from '../src/lib/auth/redirect.ts'

const token='12345678-90ab-cdef-1234-567890abcdef'
const path='/plans/shared/'+token

test('shared plan login returns to the exact original plan',()=>{
 const href=planLoginHref(token)
 assert.equal(safeRedirect(new URL(href,'https://www.planwedly.com').searchParams.get('redirect')),path)
 assert.equal(sharedPlanReturnPath(path),path)
 assert.equal(new URL(planLoginHref(),'https://www.planwedly.com').searchParams.get('redirect'),'/plans')
})
test('only exact UUID shared-plan paths may continue through signup and onboarding',()=>{
 for(const bad of [null,'https://evil.invalid'+path,'//evil.invalid','/dashboard','/plans/shared/not-a-token',path+'?returnTo=/admin',path+'#fragment',path+'/extra',path+'/../..']) assert.equal(sharedPlanReturnPath(bad),null)
 assert.equal(new URL(planLoginHref('not-a-token'),'https://www.planwedly.com').searchParams.get('redirect'),'/plans')
})
