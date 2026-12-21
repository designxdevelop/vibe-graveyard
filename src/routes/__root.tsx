import { lazy, Suspense, useRef, useState } from 'react'
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { webMcpTrialHeaders } from '@/server/webmcp-trials'
import { WebMcp } from '@/components/WebMcp'
import { Header } from '@/components/Header'
import { CRTOverlay } from '@/components/CRTOverlay'
import { PixelIcon } from '@/components/PixelIcon'
import { socialImageMeta } from '@/lib/memorial'
import appCss from '../styles.css?url'

const GhostHunterGame = lazy(() => import('@/components/GhostHunterGame').then(m => ({ default: m.GhostHunterGame })))
const description = 'A cemetery for side projects you’re still “working on.” Press F to pay respects, or bury one of your own.'

export const Route = createRootRoute({
  headers: createIsomorphicFn().server(() => webMcpTrialHeaders(new URL(getRequest().url))),
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Vibe Graveyard — Where Abandoned Projects Rest' },
      { name: 'description', content: description },
      { name: 'theme-color', content: '#060806' },
      { property: 'og:title', content: 'Vibe Graveyard' },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      ...socialImageMeta(
        'https://vibegraveyard.rip/og-image.png',
        'Vibe Graveyard. A pixel reaper waits under a full moon. Press F to pay respects.',
      ),
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: 'Vibe Graveyard' },
      { name: 'twitter:description', content: description },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/png', href: '/favicon.png' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
    ],
  }),
  component: RootComponent,
  notFoundComponent: () => (
    <div className="wrap empty">
      <PixelIcon name="ghost" size={42} />
      <h1>Page not found</h1>
      <a href="/" className="pixel-btn">Back to the graveyard</a>
    </div>
  ),
})

function RootComponent() {
  const [playing, setPlaying] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  return (
    <html lang="en">
      <head><HeadContent /></head>
      <body>
        <CRTOverlay />
        <Header />
        <main><WebMcp><Outlet /></WebMcp></main>
        <footer className="site-footer wrap">
          <p>A rare finished project by <a href="https://designxdevelop.com/">Design X Develop</a>.</p>
          <button type="button" onClick={() => { setPlaying(true); dialog.current?.showModal() }}>
            <PixelIcon name="coin" size={16} /> Insert coin to continue
          </button>
        </footer>
        <dialog ref={dialog} aria-label="Ghost Hunter" onClose={() => setPlaying(false)}>
          {playing && (
            <Suspense fallback={<button onClick={() => dialog.current?.close()}>Loading game…</button>}>
              <GhostHunterGame onClose={() => dialog.current?.close()} />
            </Suspense>
          )}
        </dialog>
        <Scripts />
      </body>
    </html>
  )
}
