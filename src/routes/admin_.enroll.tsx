import { createFileRoute } from '@tanstack/react-router'
import { AdminLogin } from '@/components/AdminLogin'

export const Route = createFileRoute('/admin_/enroll')({
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { adminAuth } = await import('@/server/admin-auth')
        return adminAuth(request, 'enroll')
      },
    },
  },
  component: () => <AdminLogin mode="enroll" />,
})
