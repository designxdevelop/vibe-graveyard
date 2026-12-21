import assert from 'node:assert/strict'
import test from 'node:test'
import { downloadDeathCertificate } from '../src/lib/death-certificate.ts'
import { GRAVE_LIMITS } from '../src/lib/grave-input.ts'

// Record canvas text with full-width glyphs to exercise wrapping without a DOM.
function capture(t) {
  const lines = []
  const ctx = {
    drawImage() {},
    get size() { return Number(this.font.match(/(\d+)px/)[1]) },
    measureText(text) { return { width: Array.from(text).length * this.size } },
    fillText(text, x, y) {
      const left = x - this.measureText(text).width / 2
      assert.ok(left >= 0 && left + this.measureText(text).width <= canvas.width)
      assert.ok(y >= this.size / 2 && y + this.size / 2 <= canvas.height)
      lines.push(text)
    },
  }
  const canvas = {
    getContext: () => ctx,
    toBlob: (resolve, type) => resolve(new Blob([], { type })),
  }
  const link = { click: t.mock.fn() }
  globalThis.Image = class { async decode() {} }
  t.after(() => { delete globalThis.Image })
  globalThis.document = { createElement: tag => tag === 'canvas' ? canvas : link }
  t.after(() => { delete globalThis.document })
  t.mock.method(globalThis, 'setTimeout', callback => queueMicrotask(callback))
  return { canvas, link, lines }
}

test('a certificate keeps the full inscription while omitting all private fields', async t => {
  const { canvas, link, lines } = capture(t)
  const name = '墓'.repeat(GRAVE_LIMITS.name)
  const epitaph = '碑'.repeat(GRAVE_LIMITS.epitaph)
  const causeOfDeath = '亡'.repeat(GRAVE_LIMITS.causeOfDeath)
  await downloadDeathCertificate({
    name, epitaph, causeOfDeath, birthDate: '', deathDate: '',
    url: 'https://private.test', submittedBy: 'private-author', id: 'private-id',
  })
  assert.deepEqual([canvas.width, canvas.height], [1200, 630])
  const text = lines.join('')
  for (const field of [name, epitaph, causeOfDeath, 'vibegraveyard.rip']) {
    assert.ok(text.includes(field))
  }
  assert.doesNotMatch(text, /private|Invalid Date/)
  assert.equal(lines.filter(line => line === 'Unknown').length, 2)
  assert.equal(link.click.mock.callCount(), 1)
  assert.match(link.download, /-death-certificate\.png$/)
  assert.ok(Buffer.byteLength(link.download) <= 255)
})

test('a single date is identified without converting calendar days to local time', async t => {
  const { lines } = capture(t)
  await downloadDeathCertificate({
    name: 'Draft', causeOfDeath: 'Scope creep', epitaph: 'One more thing.',
    birthDate: '', deathDate: '2026-12-19',
  })
  assert.deepEqual(lines.slice(lines.indexOf('DATE OF BIRTH'), lines.indexOf('DATE OF BIRTH') + 4),
    ['DATE OF BIRTH', 'DATE OF DEATH', 'Unknown', 'Dec 19, 2026'])
})
