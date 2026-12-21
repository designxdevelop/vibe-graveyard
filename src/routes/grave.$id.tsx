import { useEffect, useState } from 'react'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { Copy, ExternalLink, Star } from 'lucide-react'
import { getGrave, parseTechStack } from '@/server/graves'
import { isProjectUrl } from '@/lib/grave-input'
import { certificateMeta, memorialUrl, obituary } from '@/lib/memorial'
import { Stone } from '@/components/Gravestone'
import { GraveyardBackground } from '@/components/GraveyardBackground'
import { PressF, useRespectShortcut } from '@/components/PressF'
import { PixelIcon } from '@/components/PixelIcon'
import { CertificateButton } from '@/components/CertificateButton'

export const Route = createFileRoute('/grave/$id')({
  loader: async ({ params }) => {
    const grave = await getGrave({ data: params.id })
    if (!grave) throw notFound()
    return grave
  },
  head: ({ loaderData: grave }) => {
    if (!grave) return { meta: [{ title: 'Grave not found — Vibe Graveyard' }, { name: 'robots', content: 'noindex' }] }
    const title = 'RIP ' + grave.name + ' — Vibe Graveyard'
    const description = grave.epitaph + ' · ' + grave.causeOfDeath
    return {
      meta: [
        { title },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:url', content: memorialUrl(grave.id) },
        ...certificateMeta(grave),
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
      ],
      links: [{ rel: 'canonical', href: memorialUrl(grave.id) }],
    }
  },
  component: GraveDetailPage,
  notFoundComponent: () => (
    <div className="wrap empty">
      <PixelIcon name="ghost" size={42} />
      <h1>Grave not found</h1>
      <p>This project may have been resurrected.</p>
      <Link to="/" className="pixel-btn">Back to the graveyard</Link>
    </div>
  ),
})

function GraveDetailPage() {
  const grave = Route.useLoaderData()
  const [count, setCount] = useState(grave.respectCount)
  const [copy, setCopy] = useState<'ready' | 'copied' | { manual: string }>('ready')
  const url = memorialUrl(grave.id)
  const tech = parseTechStack(grave)
  const external = isProjectUrl(grave.url) ? new URL(grave.url) : null
  const days = grave.birthDate && grave.deathDate ?
    Math.round((Date.parse(grave.deathDate) - Date.parse(grave.birthDate)) / 86_400_000) : null

  useRespectShortcut()
  useEffect(() => {
    setCount(grave.respectCount)
    setCopy('ready')
  }, [grave.id, grave.respectCount])

  useEffect(() => {
    if (copy !== 'copied') return
    const timer = window.setTimeout(() => setCopy('ready'), 2200)
    return () => window.clearTimeout(timer)
  }, [copy])

  async function copyLink() {
    // Locally seeded graves only exist on the developer's machine.
    const { hostname, origin } = window.location
    const link = ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
      ? origin + new URL(url).pathname
      : url
    try {
      await navigator.clipboard.writeText(link)
      setCopy('copied')
    } catch {
      setCopy({ manual: link })
    }
  }

  return (
    <div className="memorial">
      <GraveyardBackground />
      <div className="wrap memorial-content">
        <h1 className="sr-only">Here lies {grave.name}</h1>
        <Stone grave={grave} count={count}>
          <PressF key={grave.id} primary id={grave.id} name={grave.name} count={grave.respectCount} onChange={setCount} />
        </Stone>

        <div className="memorial-actions">
          <CertificateButton grave={grave} />
          <button type="button" className="text-link" onClick={copyLink} aria-live="polite">
            <Copy size={16} aria-hidden="true" /> {copy === 'copied' ? 'Copied' : 'Copy link'}
          </button>
          <a className="text-link" href={'https://twitter.com/intent/tweet?' + new URLSearchParams({ text: obituary(grave), url })}
            target="_blank" rel="noopener noreferrer">Share on X <ExternalLink size={15} aria-hidden="true" /></a>
        </div>
        {typeof copy === 'object' && (
          <input className="pixel-input manual-copy" readOnly aria-label="Link to this grave" value={copy.manual}
            autoFocus onFocus={event => event.currentTarget.select()} />
        )}

        <div className="remains">
          {external && <a className="text-link accent" href={external.href} target="_blank" rel="noopener noreferrer nofollow ugc">
            Visit remains <ExternalLink size={15} aria-hidden="true" />
          </a>}
          {days !== null && days > 0 && <span>{days} {days === 1 ? 'day' : 'days'} alive</span>}
          {grave.starCount !== null && <span><Star size={14} aria-hidden="true" /> {grave.starCount.toLocaleString('en-US')} {grave.starCount === 1 ? 'star' : 'stars'}</span>}
          {tech.length > 0 && <span>Built with {tech.join(', ')}</span>}
          {grave.submittedBy && <span>Buried by {grave.submittedBy}</span>}
        </div>
      </div>
    </div>
  )
}
