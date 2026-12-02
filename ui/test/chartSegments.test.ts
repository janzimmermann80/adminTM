import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registrationSegmentHeights } from '../src/chartSegments'

test('small demo segments are visible while the bar stays within its height', () => {
  const result = registrationSegmentHeights(100, 80, 20, 1, 120)
  assert.equal(result.demo, 8)
  assert.ok(result.paid > 0)
  assert.ok(result.trial > 0)
  assert.ok(result.paid + result.trial + result.demo < 120)
})

test('zero, tiny and all-demo bars do not create or overflow segments', () => {
  assert.deepEqual(registrationSegmentHeights(0, 0, 0, 0, 0), { paid: 0, trial: 0, demo: 0 })
  assert.equal(registrationSegmentHeights(10, 5, 1, 0, 12).demo, 0)
  const tiny = registrationSegmentHeights(2, 2, 1, 1, 3)
  assert.ok(tiny.demo > 0 && tiny.trial > 0)
  assert.ok(tiny.demo + tiny.trial <= 3)
  assert.deepEqual(registrationSegmentHeights(1, 1, 0, 1, 3), { paid: 0, trial: 0, demo: 3 })
})
