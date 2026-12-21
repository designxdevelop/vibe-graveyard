import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { memorialUrl } from '../lib/memorial.ts'
import { submission } from './grave-validation.ts'
import type { submitGrave } from './graves'

const inputSchema = submission.strict()

function toolError(text: string) {
  return { isError: true, content: [{ type: 'text' as const, text }] }
}

function burialServer(submit: typeof submitGrave) {
  const server = new McpServer({ name: 'vibe-graveyard', version: '1.0.0' })
  // The SDK creates a server per request. A legacy batch can contain multiple calls.
  let attempted = false
  server.registerTool('bury_project', {
    title: 'Bury a project',
    description: 'Submit one project to Vibe Graveyard. Get explicit permission to publish the exact details first. All fields may become public immediately. Use YYYY-MM-DD for dates and an HTTP or HTTPS project URL. Omit unknown details.',
    inputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async data => {
    if (attempted) return toolError('Submit only one project per request.')
    attempted = true
    try {
      const result = await submit({ data })
      if (result.status === 'rate-limited') {
        return toolError('Too many burials. Wait a minute before trying again.')
      }
      if (result.status === 'pending') {
        return {
          content: [{ type: 'text', text: 'Queued for moderation. No public memorial yet. Please do not resubmit.' }],
          structuredContent: { status: result.status },
        }
      }
      const url = memorialUrl(result.id)
      const certificateUrl = url + '/certificate.png'
      return {
        content: [{ type: 'text', text: `Buried. Pay respects at ${url}\nDeath certificate: ${certificateUrl}` }],
        structuredContent: { status: result.status, memorialUrl: url, certificateUrl },
      }
    } catch {
      return toolError('Could not confirm the burial. Check the graveyard before trying again.')
    }
  })
  return server
}

export function handleMcp(request: Request, submit: typeof submitGrave) {
  const url = new URL(request.url)
  const origin = request.headers.get('origin')
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  const publicSite = ['https://vibegraveyard.rip', 'https://www.vibegraveyard.rip'].includes(url.origin)
  if ((!local && !publicSite) || (origin !== null && origin !== url.origin)) {
    return new Response('Untrusted origin.', { status: 403 })
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return new Response('Expected application/json.', { status: 415 })
  }
  const handler = createMcpHandler(() => burialServer(submit), {
    legacy: 'stateless',
    maxRequestBodySize: 16 * 1024,
  })
  return handler.fetch(request)
}
