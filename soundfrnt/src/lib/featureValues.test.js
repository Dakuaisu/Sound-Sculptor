import test from 'node:test'
import assert from 'node:assert/strict'
import { sliderTarget, formatTarget } from './featureValues.js'

test('slider positions map to the actual indexed feature range', () => {
  assert.equal(sliderTarget(0, [30, 250]), 30)
  assert.equal(sliderTarget(50, [30, 250]), 140)
  assert.equal(sliderTarget(100, [30, 250]), 250)
})

test('targets display physical units or normalized percentages', () => {
  assert.equal(formatTarget('tempo', 139.476), '139 BPM')
  assert.equal(formatTarget('loudness', -25.8455), '-25.8 dB')
  assert.equal(formatTarget('loudness', -0.04), '0.0 dB')
  assert.equal(formatTarget('energy', 0.72), '72%')
})
