import test from 'node:test'
import assert from 'node:assert/strict'
import { isCurrentGeneration, shouldSubmitPrompt } from './aiPrompt.js'

test('only Enter outside IME composition submits; Shift+Enter remains a newline', () => {
  assert.equal(shouldSubmitPrompt({ key: 'Enter', nativeEvent: {} }), true)
  assert.equal(shouldSubmitPrompt({ key: 'Enter', shiftKey: true, nativeEvent: {} }), false)
  assert.equal(shouldSubmitPrompt({ key: 'Enter', nativeEvent: { isComposing: true } }), false)
  assert.equal(shouldSubmitPrompt({ key: 'Enter', nativeEvent: { isComposing: false, keyCode: 229 } }), false)
})

test('a late generation is ignored after leaving the page, replacing the request, or aborting', () => {
  const request = new AbortController()
  const path = '/create/ai'
  assert.equal(isCurrentGeneration(request, request, path, path), true)
  assert.equal(isCurrentGeneration(request, request, path, '/about'), false)
  assert.equal(isCurrentGeneration(request, new AbortController(), path, path), false)
  request.abort()
  assert.equal(isCurrentGeneration(request, request, path, path), false)
})
