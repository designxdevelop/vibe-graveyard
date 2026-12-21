import assert from 'node:assert/strict'
import test from 'node:test'
import { handleMcp } from '../src/server/mcp.ts'

const site = 'https://vibegraveyard.rip'
const clientInfo = { name: 'test', version: '1' }
const project = { name: 'Draft', causeOfDeath: 'Renamed', epitaph: 'The domain went first.' }
const call = (fields = {}) => ({
  jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'bury_project', arguments: { ...project, ...fields } },
})

function post(message, submit, headers = {}, host = site) {
  return handleMcp(new Request(host + '/mcp', {
    method: 'POST',
    headers: { accept: 'application/json, text/event-stream', 'content-type': 'application/json; charset=utf-8', ...headers },
    body: JSON.stringify(message),
  }), submit)
}

async function rpc(response) {
  assert.equal(response.status, 200)
  if (response.headers.get('content-type').includes('application/json')) return response.json()
  const data = (await response.text()).split('\n').find(line => line.startsWith('data: '))
  return JSON.parse(data.slice(6))
}

test('stateless initialization and discovery expose only the public burial tool', async () => {
  const init = await post({
    jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo },
  })
  assert.equal(init.headers.has('mcp-session-id'), false)
  assert.equal((await rpc(init)).result.protocolVersion, '2025-11-25')
  assert.equal((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202)
  const { result } = await rpc(await post({ jsonrpc: '2.0', id: 2, method: 'tools/list' }))
  assert.deepEqual(result.tools.map(tool => tool.name), ['bury_project'])
  const [tool] = result.tools
  assert.equal(tool.annotations.readOnlyHint, false)
  assert.equal(tool.annotations.idempotentHint, false)
  assert.deepEqual(tool.inputSchema.required, Object.keys(project))
  assert.equal(tool.inputSchema.additionalProperties, false)
})

test('a 2026 client receives canonical memorial and certificate links only after approval', async () => {
  const message = call({ birthDate: '2025-12-01', deathDate: '2026-05-15', submittedBy: ' Jo ' })
  message.params._meta = {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28',
    'io.modelcontextprotocol/clientInfo': clientInfo,
    'io.modelcontextprotocol/clientCapabilities': {},
  }
  const submit = test.mock.fn(async () => ({ status: 'approved', id: 'abc' }))
  const response = await post(message, submit, {
    origin: site, 'mcp-method': 'tools/call', 'mcp-name': 'bury_project', 'mcp-protocol-version': '2026-07-28',
  })
  const { result } = await rpc(response)
  assert.equal(submit.mock.callCount(), 1)
  assert.deepEqual(submit.mock.calls[0].arguments, [{ data: {
    ...project, birthDate: '2025-12-01', deathDate: '2026-05-15', submittedBy: 'Jo', techStack: [], url: '', starCount: null,
  } }])
  assert.deepEqual(result.structuredContent, {
    status: 'approved', memorialUrl: site + '/grave/abc', certificateUrl: site + '/grave/abc/certificate.png',
  })
})

test('queued submissions expose no private data, and failures are actionable', async () => {
  const pending = await rpc(await post(call(), async () => ({ status: 'pending', id: 'private' })))
  assert.deepEqual(pending.result.structuredContent, { status: 'pending' })
  assert.doesNotMatch(JSON.stringify(pending), /private|https:/)
  const limited = await rpc(await post(call(), async () => ({ status: 'rate-limited' })))
  assert.equal(limited.result.isError, true)
  assert.match(limited.result.content[0].text, /Wait a minute/)
  const failed = await rpc(await post(call(), async () => { throw new Error('private details') }))
  assert.equal(failed.result.isError, true)
  assert.doesNotMatch(JSON.stringify(failed), /private details/)
})

test('invalid fields, admin tool names and client-supplied approval never reach submission', async () => {
  const submit = test.mock.fn()
  for (const fields of [
    { status: 'approved' }, { name: ' ' }, { birthDate: '2026-04-02', deathDate: '2026-04-01' }, { url: 'file:///test' },
  ]) {
    assert.equal((await rpc(await post(call(fields), submit))).result.isError, true)
  }
  const admin = call()
  admin.params.name = 'moderateGrave'
  assert.equal((await rpc(await post(admin, submit))).error.code, -32602)
  assert.equal(submit.mock.callCount(), 0)
})

test('untrusted hosts, origins, wrong media types and oversized bodies never reach submission', async () => {
  const submit = test.mock.fn()
  assert.equal((await post(call(), submit, {}, 'https://bad.test')).status, 403)
  for (const origin of ['https://bad.test', 'null', '']) {
    assert.equal((await post(call(), submit, { origin })).status, 403)
  }
  assert.equal((await post(call(), submit, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await post(call(), submit, { 'content-length': '65536' })).status, 413)
  assert.equal((await post(call({ name: 'x'.repeat(16384) }), submit)).status, 413)
  assert.equal(submit.mock.callCount(), 0)
})

test('a legacy request batch cannot create multiple graves', async () => {
  const submit = test.mock.fn(async () => ({ status: 'pending' }))
  const response = await post([call(), { ...call(), id: 2 }], submit)
  const body = await response.text()
  assert.equal(submit.mock.callCount(), 1)
  assert.match(body, /one project per request/)
})
