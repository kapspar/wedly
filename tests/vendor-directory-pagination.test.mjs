import assert from 'node:assert/strict'
import test from 'node:test'
import { directoryPageCount, directoryRange, requestedDirectoryPage } from '../src/lib/vendors/directory-pagination.ts'
import { directoryHref } from '../src/lib/vendors/traditions.ts'

test('directory pages cover each range once with a 24-vendor limit', () => {
  assert.deepEqual(directoryRange(1), { start: 0, end: 23 })
  assert.deepEqual(directoryRange(2), { start: 24, end: 47 })
  assert.deepEqual(directoryRange(25), { start: 576, end: 599 })
  assert.equal(directoryPageCount(594), 25)
  assert.equal(directoryPageCount(48), 2)
  assert.equal(directoryPageCount(0), 1)
})

test('invalid and repeated page parameters start on page one', () => {
  for (const value of [undefined, '', '0', '-1', '2.5', '5e2', ['1', '2'], '9007199254740992']) {
    assert.equal(requestedDirectoryPage(value), 1)
  }
  assert.equal(requestedDirectoryPage('2'), 2)
  assert.ok(directoryRange(requestedDirectoryPage('9007199254740991')).end < 2 ** 31)
})

test('pagination URLs preserve directory and category filters', () => {
  assert.equal(directoryHref('/vendors', { q: 'A&B', city: 'Ajax', serves: 'GTA', tradition: 'tamil-hindu', page: '2' }),
    '/vendors?q=A%26B&city=Ajax&serves=GTA&tradition=tamil-hindu&page=2')
  assert.equal(directoryHref('/vendors/photographers', { service: 'photography', tradition: 'christian', page: '2' }),
    '/vendors/photographers?service=photography&tradition=tamil-christian&page=2')
})
