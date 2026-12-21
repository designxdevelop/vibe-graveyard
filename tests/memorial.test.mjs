import assert from 'node:assert/strict'
import test from 'node:test'
import { certificateMeta, lifespan, memorialUrl, obituary, socialDates } from '../src/lib/memorial.ts'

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

test('Open Graph and X share the public certificate URL and accessible inscription', () => {
  const meta = certificateMeta({
    id: 'one/two', birthDate: '2026-06-12', deathDate: '', name: 'Baseball Bench', epitaph: 'Game over.', causeOfDeath: 'Rain delay',
    url: 'https://private.test', submittedBy: 'private-author',
  })
  const tags = Object.fromEntries(meta.map(tag => [tag.property ?? tag.name, tag.content]))
  assert.equal(tags['og:image'], 'https://vibegraveyard.rip/grave/one%2Ftwo/certificate.png')
  assert.equal(tags['twitter:image'], tags['og:image'])
  assert.equal(tags['og:image:alt'], 'Death certificate for Baseball Bench. Date of birth: Jun 12, 2026. Date of death: Unknown. Cause of death: Rain delay')
  assert.equal(tags['twitter:image:alt'], tags['og:image:alt'])
  assert.equal(tags['og:image:type'], 'image/png')
  assert.deepEqual([tags['og:image:width'], tags['og:image:height']], ['1200', '630'])
  assert.doesNotMatch(JSON.stringify(meta), /private/)
})

test('social cards identify missing death dates without guessing from the last push', () => {
  const dates = (birthDate, deathDate) => socialDates({ birthDate, deathDate })
  assert.equal(dates('2026-06-12', ''), 'Born Jun 12, 2026 · Date of death unknown')
  assert.equal(dates('', ''), 'Date of death unknown')
  assert.equal(dates('', '2026-10-22'), 'Died Oct 22, 2026')
  assert.equal(dates('2026-06-12', '2026-10-22'), 'Born Jun 12, 2026 · Died Oct 22, 2026')
})
