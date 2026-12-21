import assert from 'node:assert/strict'
import test from 'node:test'
import { registerWebMcp } from '../src/lib/webmcp-register.ts'
import { burialTool } from '../src/lib/webmcp.ts'
import { webMcpTrialHeaders } from '../src/server/webmcp-trials.ts'

const project = { name: 'Someday', causeOfDeath: 'Scheduling conflicts', epitaph: 'Next week.' }

test('only the registered origin serves both WebMCP trials on public HTML pages', () => {
  const site = 'https://vibegraveyard.rip'
  for (const path of ['/', '/submit?via=mcp', '/grave/abc']) {
    const tokens = webMcpTrialHeaders(new URL(path, site))['Origin-Trial'].split(', ')
    assert.equal(new Set(tokens).size, 2)
    for (const token of tokens) assert.match(token, /^[A-Za-z0-9+/]{120,}={0,2}$/)
  }
  for (const url of ['/admin', '/admin/enroll', '/mcp', '/grave/abc/certificate.png',
    'https://www.vibegraveyard.rip', 'http://localhost:3000', 'http://vibegraveyard.rip']) {
    assert.equal(webMcpTrialHeaders(new URL(url, site)), undefined)
  }
})

test('registration is limited to top-level public pages with WebMCP support', async () => {
  let ready
  let registered
  const page = {
    location: { pathname: '/' },
    document: {},
    confirm: assert.fail,
  }
  page.top = page
  const context = {
    waitForToolsUntil(promise) { ready = promise },
    async registerTool(tool, { signal }) { registered = { tool, signal } },
  }
  assert.equal(registerWebMcp(page, assert.fail), undefined)
  page.document.modelContext = context
  page.location.pathname = '/admin'
  assert.equal(registerWebMcp(page, assert.fail), undefined)
  page.location.pathname = '/'
  assert.equal(registerWebMcp({ ...page }, assert.fail), undefined)
  const stop = registerWebMcp(page, assert.fail)
  stop()
  await ready
  assert.equal(registered, undefined)

  for (const path of ['/', '/submit', '/grave/abc']) {
    page.location.pathname = path
    const unregister = registerWebMcp(page, assert.fail)
    await ready
    const { tool, signal } = registered
    assert.equal(signal.aborted, false)
    assert.equal(tool.name, 'bury_project')
    assert.equal(tool.annotations.consequentialHint, true)
    assert.deepEqual(tool.inputSchema.required, ['name', 'causeOfDeath', 'epitaph'])
    assert.equal(tool.inputSchema.additionalProperties, false)
    page.location.pathname = '/admin'
    assert.equal((await tool.execute(project)).status, 'cancelled')
    unregister()
    assert.equal(signal.aborted, true)
    page.location.pathname = '/'
    assert.equal((await tool.execute(project)).status, 'cancelled')
  }
})

test('the guide only advertises WebMCP after successful registration', async () => {
  const page = { location: { pathname: '/submit' }, document: {} }
  page.top = page
  const states = []
  const register = () => registerWebMcp(page, assert.fail, value => states.push(value))
  register()
  assert.deepEqual(states, [false])

  let ready
  const context = page.document.modelContext = {
    waitForToolsUntil(promise) { ready = promise },
    async registerTool() { throw new Error('Registration denied') },
  }
  const stopFailed = register()
  await ready
  assert.deepEqual(states, [false, false])
  stopFailed()

  const registration = Promise.withResolvers()
  context.registerTool = () => registration.promise
  const stop = register()
  assert.deepEqual(states, [false, false])
  registration.resolve()
  await ready
  assert.deepEqual(states, [false, false, true])
  stop()
})

test('a late registration cannot mark another page as ready', async () => {
  const started = Promise.withResolvers()
  const registration = Promise.withResolvers()
  let ready
  const page = {
    location: { pathname: '/' },
    document: { modelContext: {
      waitForToolsUntil(promise) { ready = promise },
      registerTool() { started.resolve(); return registration.promise },
    } },
  }
  page.top = page
  const changes = []
  const stop = registerWebMcp(page, assert.fail, value => changes.push(value))
  await started.promise
  stop()
  registration.resolve()
  await ready
  assert.deepEqual(changes, [])
})

test('the user sees all normalized details before the first write', async () => {
  const data = { ...project, epitaph: 'Next week.\nMaybe.', url: 'https://example.org/app',
    birthDate: '2026-04-01', deathDate: '2026-04-02', techStack: ['JS', 'CSS'], starCount: 0, submittedBy: 'Ada' }
  const signal = new AbortController().signal
  const calls = []
  const tool = burialTool(async payload => {
    calls.push(payload)
    return { status: 'approved', id: 'abc' }
  }, text => {
    assert.equal(calls.length, 0)
    assert.match(text, /public immediately/)
    for (const value of Object.values(data)) {
      assert.ok(text.includes(JSON.stringify(value).replace(/^"|"$/g, '')))
    }
    assert.match(text, /Stars: 0/)
    return true
  }, signal)
  const result = await tool.execute({ ...data, name: ' Someday ' }, { signal })
  assert.deepEqual(calls, [{ data, signal }])
  assert.deepEqual(result, { status: 'approved', memorialUrl: 'https://vibegraveyard.rip/grave/abc',
    certificateUrl: 'https://vibegraveyard.rip/grave/abc/certificate.png' })
})

test('invalid, cancelled and unreviewable requests never submit', async () => {
  const active = new AbortController().signal
  const tool = burialTool(assert.fail, assert.fail, active)
  for (const bad of [{ status: 'approved' }, { name: ' ' }, { url: 'file:///a' },
    { birthDate: '2026-02-30' }, { birthDate: '2026-02-02', deathDate: '2026-02-01' }]) {
    assert.equal((await tool.execute({ ...project, ...bad })).status, 'invalid')
  }
  for (const url of ['https://example.com/' + 'a'.repeat(1000), 'https://example.com/\u202efoo']) {
    assert.equal((await tool.execute({ ...project, url })).status, 'manual-review')
  }
  assert.equal((await tool.execute(project, { signal: AbortSignal.abort() })).status, 'cancelled')
  const declined = burialTool(assert.fail, () => false, active)
  assert.equal((await declined.execute(project)).status, 'cancelled')
})

test('concurrent submissions are blocked and pending reviews have no memorial link', async () => {
  let calls = 0
  const tool = burialTool(async () => {
    calls++
    return { status: 'pending' }
  }, () => true, new AbortController().signal)
  const first = tool.execute(project)
  assert.equal((await tool.execute(project)).status, 'busy')
  const result = await first
  assert.equal(calls, 1)
  assert.equal(result.status, 'pending')
  assert.equal(result.memorialUrl, undefined)
})

test('rate limits and ambiguous failures do not trigger automatic retries', async () => {
  let calls = 0
  const tool = burialTool(async () => {
    if (++calls === 1) return { status: 'rate-limited' }
    throw new Error('private error details')
  }, () => true, new AbortController().signal)
  assert.equal((await tool.execute(project)).status, 'rate-limited')
  const result = await tool.execute(project)
  assert.equal(result.status, 'unknown')
  assert.doesNotMatch(result.message, /private/)
  assert.equal(calls, 2)
})
