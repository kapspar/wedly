import assert from 'node:assert/strict'
import test from 'node:test'
import {accountReturnPath, accountSignupHref, safeRedirect} from '../src/lib/auth/redirect.ts'

test('signup retains vendor contact, save and review journeys without wedding onboarding',()=>{
  for(const path of ['/vendor/my-vendor#inquiry','/vendor/my-vendor#shortlist','/vendor/my-vendor/review','/vendors','/saved','/inquiries','/onboarding']){
    const href=accountSignupHref(path)
    assert.equal(new URL(href,'https://www.planwedly.com').searchParams.get('returnTo'),path)
    assert.equal(accountReturnPath(path),path)
    assert.equal(safeRedirect(path),path)
  }
  assert.equal(accountSignupHref(null),'/auth/signup')
  assert.equal(accountSignupHref('/vendor/get-started'),'/auth/signup/vendor')
})
test('rejects external, administrative, reserved and tampered return paths',()=>{
  for(const value of ['//evil.invalid','https://evil.invalid','/vendor/../admin','/vendor/my-vendor?redirect=//evil.invalid','/vendor/my-vendor#unrecognized','/vendor/dashboard','/vendor/get-started','/vendor/new','/vendor/claim','/admin','/account/settings','/vendor/%2f%2fevil.invalid','/vendor/foo\\bar']){
    assert.equal(accountReturnPath(value),null,value)
  }
})
test('existing exact shared-plan journeys still survive signup',()=>{
 const path='/plans/shared/12345678-90ab-cdef-1234-567890abcdef'
 assert.equal(accountReturnPath(path),path)
})
