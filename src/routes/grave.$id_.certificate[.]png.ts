import { createFileRoute } from '@tanstack/react-router'
import { getGrave } from '@/server/graves'

export const Route = createFileRoute('/grave/$id_/certificate.png')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const grave = await getGrave({ data: params.id })
        if (!grave) return new Response(null, { status: 404 })
        const { renderCertificate } = await import('@/server/certificate')
        return new Response(await renderCertificate(grave), {
          headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=300',
          },
        })
      },
    },
  },
})
