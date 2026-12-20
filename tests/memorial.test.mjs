import assert from 'node:assert/strict'
import test from 'node:test'
import { lifespan, memorialUrl, obituary } from '../src/lib/memorial.ts'

test('calendar dates keep their day in US time zones and can be left blank', () => {
  const dates = (birthDate, deathDate) => lifespan({ birthDate, deathDate })
  assert.equal(dates('', ''), '')
  assert.equal(dates('2024-02-29', ''), 'Born Feb 29, 2024')
  assert.equal(dates('', '2026-01-01'), 'Died Jan 1, 2026')
  assert.equal(dates('2026-01-01', '2026-01-01'), 'Jan 1, 2026 · Same day')
  assert.equal(dates('2025-12-31', '2026-01-01'), 'Dec 31, 2025 – Jan 1, 2026')
  assert.equal(dates('Unknown', 'Unknown'), '')
})

test('share links use a single encoded path segment and a short inscription', () => {
  assert.equal(memorialUrl('id/with#parts'), 'https://vibegraveyard.rip/grave/id%2Fwith%23parts')
  const grave = { name: 'Archive', epitaph: 'Forgot the password.', submittedBy: 'private', url: 'https://example.test' }
  assert.equal(obituary(grave), 'RIP Archive\n\nForgot the password.\n\nPress F to pay respects.')
})

test('long inscriptions leave room for the link without cutting a surrogate pair', () => {
  const text = obituary({ name: 'A'.repeat(80), epitaph: '🪦'.repeat(100) })
  assert(text.endsWith('…\n\nPress F to pay respects.'))
  assert(!/[\uD800-\uDFFF]/u.test(text))
  assert(text.length + 24 <= 280)
})
