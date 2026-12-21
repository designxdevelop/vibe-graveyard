import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { getGraves, getGlobalRespects } from '@/server/graves'
import { Gravestone } from '@/components/Gravestone'
import { GraveyardBackground } from '@/components/GraveyardBackground'
import { PressF, useRespectShortcut } from '@/components/PressF'
import { PixelIcon } from '@/components/PixelIcon'
import { useWebMcpReady } from '@/components/WebMcp'

const pageSize = 6
type Sort = 'recent' | 'respects'

export const Route = createFileRoute('/')({
  validateSearch: (query): { sort?: 'respects' } => query.sort === 'respects' ? { sort: 'respects' } : {},
  loaderDeps: ({ search }): { sort: Sort } => ({ sort: search.sort ?? 'recent' }),
  loader: async ({ deps }) => {
    const [page, globalRespects] = await Promise.all([
      getGraves({ data: { limit: pageSize, sort: deps.sort } }),
      getGlobalRespects(),
    ])
    return { page, globalRespects, sort: deps.sort }
  },
  component: HomePage,
})

function HomePage() {
  const webMcp = useWebMcpReady()
  const { page, globalRespects, sort } = Route.useLoaderData()
  const [finding, setFinding] = useState(false)
  const [error, setError] = useState(false)
  const navigate = useNavigate()
  useRespectShortcut()

  async function randomGrave() {
    const offset = Math.floor(Math.random() * page.total)
    setFinding(true)
    setError(false)
    try {
      const grave = page.graves[offset] ?? (await getGraves({ data: { limit: 1, offset, sort } })).graves[0]
      if (!grave) throw new Error('Missing grave')
      await navigate({ to: '/grave/$id', params: { id: grave.id } })
    } catch {
      setError(true)
    } finally {
      setFinding(false)
    }
  }

  return (
    <>
      <header className="hero">
        <GraveyardBackground />
        <div className="wrap">
          <h1><img className="title-art" src="/title.svg" alt="Vibe Graveyard" width={180} height={54} /></h1>
          <p>A cemetery for side projects you’re still “working on.”</p>
          <div className="hero-actions">
            <Link to="/submit" className="pixel-btn"><PixelIcon name="spade" size={21} />Bury a project</Link>
            {page.total > 1 && (
              <button type="button" className="text-link shuffle" onClick={randomGrave} disabled={finding}>
                <PixelIcon name="dice" size={18} /> Random grave
              </button>
            )}
          </div>
          <Link to="/submit" search={{ via: 'mcp' }} className="text-link assistant-link">
            Bury with AI ({webMcp === false ? 'MCP' : 'WebMCP'}) <PixelIcon name="arrow" size={14} />
          </Link>
          {error && <p role="alert">Couldn’t find a grave. Try again.</p>}
        </div>
      </header>

      <section className="wrap" aria-labelledby="graves">
        <div className="directory">
          <h2 id="graves"><PixelIcon name="grave" size={20} /> {page.total} {page.total === 1 ? 'grave' : 'graves'}</h2>
          <span className="stitch" />
          {page.total > 1 && (
            <nav aria-label="Order graves">
              <Link to="/" search={{}} resetScroll={false} activeOptions={{ exact: true }}>Newest</Link>
              <Link to="/" search={{ sort: 'respects' }} resetScroll={false}>Most mourned</Link>
            </nav>
          )}
        </div>
        {page.total ? (
          <Cemetery key={sort} page={page} sort={sort} />
        ) : (
          <div className="empty">
            <PixelIcon name="ghost" size={42} />
            <h2>Nothing buried yet.</h2>
            <Link className="text-link accent" to="/submit">Claim the first plot <PixelIcon name="arrow" /></Link>
          </div>
        )}
        <div className="grave-stats">
          <span>{page.stars.toLocaleString('en-US')} {page.stars === 1 ? 'star' : 'stars'} eulogized</span>
          <span>∞ unfinished roadmaps</span>
          <PressF primary count={globalRespects} />
        </div>
      </section>
    </>
  )
}

function Cemetery({ page, sort }: { page: Awaited<ReturnType<typeof getGraves>>; sort: Sort }) {
  const [extra, setExtra] = useState<typeof page.graves>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [more, setMore] = useState(page.hasMore)

  async function loadMore() {
    setStatus('loading')
    try {
      const result = await getGraves({ data: { sort, limit: pageSize, offset: page.graves.length + extra.length } })
      setExtra(prev => [...prev, ...result.graves])
      setMore(result.hasMore)
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }

  const graves = new Map([...page.graves, ...extra].map(grave => [grave.id, grave]))
  return (
    <>
      <div className="grave-grid">
        {[...graves.values()].map(grave => <Gravestone key={grave.id} grave={grave} />)}
        {page.total === 1 && (
          <Link to="/submit" className="open-plot">
            <PixelIcon name="spade" size={32} />
            <strong>Reserved for your project</strong>
            <span>Bury yours <PixelIcon name="arrow" /></span>
          </Link>
        )}
      </div>
      {more && (
        <div className="exhume">
          <button type="button" className="pixel-btn secondary" onClick={loadMore} disabled={status === 'loading'}>
            {status === 'loading' ? 'Digging…' : 'Exhume more graves'}
          </button>
          {status === 'error' && <p role="alert">Couldn’t load more graves. Try again.</p>}
        </div>
      )}
    </>
  )
}
