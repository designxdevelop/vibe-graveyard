import assert from 'node:assert/strict'
import test from 'node:test'
import { canPublish, moderateSubmission } from '../src/server/grave-moderation.ts'

const submission = {
  name: 'Another Todo App', causeOfDeath: 'The weekend ended', epitaph: 'I’ll finish it tomorrow.',
  url: 'https://github.com/example/todo', submittedBy: '@example', techStack: ['React'],
}
const entry = { ...submission, starCount: 0, birthDate: '2025-01-01', deathDate: '' }
const key = 'mock-direct'
const noul = value => ({ type: 'noul', noul: value })
const answers = { spam: noul(0.01), memorial: noul(0.99), harmful: noul(0.02) }
const clean = { answers }

test('publication requires a clear memorial and low probabilities of spam and harm', () => {
  assert.equal(canPublish(clean), true)
  for (const override of [
    { spam: noul(0.9) }, { harmful: noul(0.9) }, { memorial: noul(0.1) },
    { spam: noul(0.5) }, { harmful: noul(0.5) }, { memorial: noul(0.5) },
    { spam: noul(-1) }, { memorial: noul(1.1) }, { harmful: noul('0') },
    { spam: undefined }, { memorial: null }, { harmful: { type: 'score', noul: 0 } },
  ]) assert.equal(canPublish({ answers: { ...answers, ...override } }), false)
  for (const missing of [undefined, null, {}, { answers: {} }]) assert.equal(canPublish(missing), false)
})

test('only selected public fields go to Jev and a clear answer publishes', async t => {
  const send = t.mock.fn(async () => Response.json(clean))
  const result = await moderateSubmission({ ...entry, internalNote: 'omit me' }, key, send)
  assert.equal(result, 'approved')
  assert.equal(send.mock.callCount(), 1)
  const [url, init] = send.mock.calls[0].arguments
  assert.equal(url, 'https://api.typesafe.ai/v1/systemone')
  assert.equal(init.method, 'POST')
  assert.equal(init.redirect, 'manual')
  assert.ok(init.signal instanceof AbortSignal)
  assert.equal(new Headers(init.headers).get('authorization'), 'Bearer ' + key)
  const { model, state, questions } = JSON.parse(init.body)
  assert.match(model, /^jev-/)
  assert.deepEqual(state.submission, submission)
  assert.ok(!init.body.includes(key))
  assert.ok(!init.body.includes('omit me'))
  for (const id of ['spam', 'memorial', 'harmful']) assert.equal(questions[id].type, 'noul')
})

test('missing credentials and sensitive links stay pending without contacting a provider', async t => {
  const send = t.mock.fn(async () => Response.json(clean))
  assert.equal(await moderateSubmission(entry, undefined, send), 'pending')
  for (const url of [
    'http://localhost:8080', 'http://127.0.0.1', 'http://[::1]', 'https://build.internal',
    'https://example.org/?token=mock', 'https://example.org/#access_token=mock',
    'https://example.org/?s=temporary', 'https://example.org/#private', 'http://dev.internal.',
  ]) assert.equal(await moderateSubmission({ ...entry, url }, key, send), 'pending')
  assert.equal(send.mock.callCount(), 0)
})

test('a link is optional and bad verdicts, service errors and timeouts leave the grave pending', async t => {
  t.mock.method(console, 'warn', () => {})
  const noLink = { ...entry, url: '' }
  assert.equal(await moderateSubmission(noLink, key, async () => Response.json(clean)), 'approved')
  for (const send of [
    async () => Response.json({ answers: { ...answers, spam: noul(0.96) } }),
    async () => Response.json({ answers: {} }),
    async () => Response.json(clean, { status: 302 }),
    async () => Response.json(clean, { status: 429 }),
    async () => new Response('incomplete JSON'),
    async () => { throw new TypeError('Network error') },
    async () => { throw new DOMException('Timed out', 'TimeoutError') },
  ]) assert.equal(await moderateSubmission(noLink, key, send), 'pending')
})

test('only GitHub-confirmed star claims can change the public count automatically', async () => {
  const fetchStars = async (url, init) => {
    if (url === 'https://api.typesafe.ai/v1/systemone') return Response.json(clean)
    assert.equal(url, 'https://api.github.com/repos/example/todo')
    assert.equal(new Headers(init.headers).get('authorization'), null)
    return Response.json({ stargazers_count: 17 })
  }
  const grave = { ...entry, starCount: 17 }
  assert.equal(await moderateSubmission(grave, key, fetchStars), 'approved')
  assert.equal(await moderateSubmission({ ...grave, starCount: 99999 }, key, fetchStars), 'pending')
  assert.equal(await moderateSubmission({ ...grave, url: 'https://example.org/todo' }, key, fetchStars), 'pending')
  assert.equal(await moderateSubmission(grave, key, async () => Response.json(clean)), 'pending')
})
