import { createFileRoute } from '@tanstack/react-router'
import { submitGrave } from '@/server/graves'

function methodNotAllowed() {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } })
}

export const Route = createFileRoute('/mcp')({
  server: {
    handlers: {
      GET: methodNotAllowed,
      DELETE: methodNotAllowed,
      POST: async ({ request }) => {
        const { handleMcp } = await import('@/server/mcp')
        return handleMcp(request, submitGrave)
      },
    },
  },
})
