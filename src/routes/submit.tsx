import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { submitGrave, fetchGitHubStars } from '@/server/graves'
import { getGitHubRepository, GRAVE_LIMITS, isProjectUrl, localGraveDate } from '@/lib/grave-input'
import type { Inscription } from '@/lib/memorial'
import { BurialScene } from '@/components/BurialScene'
import { CertificateButton } from '@/components/CertificateButton'
import { Stone } from '@/components/Gravestone'
import { PixelIcon } from '@/components/PixelIcon'
import { useWebMcpReady } from '@/components/WebMcp'
import epitaphs from '@/data/epitaphs.json'

const causes = [
  'Scope creep',
  'Bought another domain',
  'Couldn’t center the div',
  'Turns out Excel already does this',
  'Accidentally got a job',
  'One last rewrite',
  'Free trial expired',
  'Found an open source version',
  'The weekend ended',
  'Forgot which email I used',
  'Apple added it to Settings',
]
const blank = {
  name: '', causeOfDeath: '', epitaph: '', url: '', birthDate: '',
  deathDate: '', techStack: '', submittedBy: '', starCount: '',
}
const example = {
  name: 'Yet Another Todo App',
  causeOfDeath: 'The weekend ended',
  epitaph: 'I’ll finish it tomorrow.',
}

const title = 'Bury a project — Vibe Graveyard'
const description = 'Write an epitaph for your abandoned side project and get its death certificate.'

export const Route = createFileRoute('/submit')({
  validateSearch: (query): { via?: 'mcp' } => query.via === 'mcp' ? { via: 'mcp' } : {},
  head: () => ({
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: 'https://vibegraveyard.rip/submit' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
    ],
  }),
  component: SubmitPage,
})

function Dice({ label, roll }: { label: string; roll: () => void }) {
  return (
    <button className="shuffle text-link" type="button" aria-label={'Random ' + label} onClick={roll}>
      <PixelIcon name="dice" size={15} /> Roll
    </button>
  )
}

const mcpUrl = 'https://vibegraveyard.rip/mcp'

function AssistantSetup({ expanded = false }: { expanded?: boolean }) {
  const webMcp = useWebMcpReady()
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle')
  const examplePrompt = (
    <blockquote>“Use <code>bury_project</code> to bury my calendar app, Someday. It died of scheduling conflicts. Write an epitaph and show me before you submit.”</blockquote>
  )

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(mcpUrl)
      setCopy('copied')
    } catch {
      setCopy('manual')
    }
  }

  return (
    <details className="assistant-burial" open={expanded} onToggle={() => setCopy('idle')}>
      <summary>Bury with AI <span>WebMCP / MCP</span></summary>
      {webMcp && <>
        <p><strong>WebMCP is ready.</strong> Keep this tab open and try this in a compatible browser assistant.</p>
        {examplePrompt}
      </>}
      {webMcp === false && <p>WebMCP is unavailable in this tab. You can still use an MCP client.</p>}
      <p>{webMcp ? 'Prefer a separate MCP client? ' : ''}Add this URL to your MCP client as a Streamable HTTP server and choose <strong>No authentication</strong>.</p>
      <div className="mcp-address">
        <code>{mcpUrl}</code>
        <button type="button" className="text-link" onClick={copyUrl} aria-live="polite">
          {copy === 'copied' ? 'Copied!' : 'Copy URL'}
        </button>
      </div>
      {copy === 'manual' && <p role="status">Select the URL above and copy it manually.</p>}
      {!webMcp && examplePrompt}
      <p>Review the details before you confirm. Your memorial may go live immediately.</p>
    </details>
  )
}

function SubmitPage() {
  const { via } = Route.useSearch()
  const [draft, setDraft] = useState(blank)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<(Inscription & { id?: string }) | null>(null)
  const [error, setError] = useState('')
  const [lookup, setLookup] = useState<'idle' | 'pending' | 'failed'>('idle')
  const request = useRef(0)

  // The server doesn't know the visitor's calendar day.
  useEffect(() => {
    setDraft(prev => ({ ...prev, deathDate: localGraveDate() }))
  }, [])

  function field(key: keyof typeof blank, value: string) {
    setError('')
    if (key === 'url' || key === 'starCount') {
      request.current++
      setLookup('idle')
    }
    setDraft(prev => ({ ...prev, [key]: value }))
  }

  function bind(key: keyof typeof blank) {
    return {
      name: key, value: draft[key],
      onChange: (event: FormEvent<HTMLInputElement | HTMLTextAreaElement>) => field(key, event.currentTarget.value),
    }
  }

  function roll(key: 'causeOfDeath' | 'epitaph', pool: string[]) {
    const other = pool.filter(value => value !== draft[key])
    field(key, other[Math.floor(Math.random() * other.length)])
  }

  async function getStars() {
    const current = ++request.current
    setLookup('pending')
    try {
      const result = await fetchGitHubStars({ data: draft.url.trim() })
      if (request.current !== current) return
      if (result.stars === null) setLookup('failed')
      else field('starCount', String(result.stars))
    } catch {
      if (request.current === current) setLookup('failed')
    }
  }

  const inscription = {
    name: draft.name.trim(), causeOfDeath: draft.causeOfDeath.trim(),
    epitaph: draft.epitaph.trim(), birthDate: draft.birthDate, deathDate: draft.deathDate,
  }

  const techStack = draft.techStack.split(',').map(tech => tech.trim()).filter(Boolean)

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || lookup === 'pending') return
    if (!inscription.name || !inscription.causeOfDeath || !inscription.epitaph) {
      setError('Fill in all three lines on the stone.')
      return
    }
    if (techStack.length > GRAVE_LIMITS.techItems || techStack.some(tech => tech.length > GRAVE_LIMITS.techItem)) {
      setError('List up to 30 technologies, each 48 characters or fewer.')
      return
    }
    if (draft.url.trim() && !isProjectUrl(draft.url.trim())) {
      setError('Use a public link starting with https:// or http://.')
      return
    }
    setReady(true)
    window.scrollTo(0, 0)
  }

  async function bury() {
    setBusy(true)
    setError('')
    try {
      const result = await submitGrave({
        data: {
          ...inscription, techStack, url: draft.url.trim(),
          submittedBy: draft.submittedBy.trim(), starCount: draft.starCount ? Number(draft.starCount) : null,
        },
      })
      if (result.status === 'rate-limited') {
        setError('The undertaker needs a breather. Wait a minute and try again.')
        return
      }
      setReceipt(result.status === 'approved' ? { ...inscription, id: result.id } : inscription)
      window.scrollTo(0, 0)
    } catch {
      setError('Couldn’t submit the grave. Your inscription is still here. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const preview = {
    ...inscription,
    name: inscription.name || example.name,
    causeOfDeath: inscription.causeOfDeath || example.causeOfDeath,
    epitaph: inscription.epitaph || example.epitaph,
  }

  if (ready) return (
    <BurialScene grave={inscription} busy={busy} error={error} onBury={bury}
      onEdit={() => { setReady(false); setError('') }}>
      {receipt && (
        <section className="receipt">
          <h2 tabIndex={-1} autoFocus>{receipt.id ? 'Your grave is live' : 'Grave submitted'}</h2>
          <p>{receipt.id
            ? 'Send the link to everyone who asked when it would ship.'
            : 'The undertaker will review it before it goes public. Your death certificate is ready now.'}</p>
          <CertificateButton grave={receipt} />
          <div className="receipt-actions">
            {receipt.id
              ? <Link to="/grave/$id" params={{ id: receipt.id }} className="text-link accent">Visit your grave</Link>
              : <Link to="/" className="text-link accent">Back to graves</Link>}
            <button type="button" className="text-link" onClick={() => {
              setReady(false)
              setReceipt(null)
              setDraft({ ...blank, deathDate: localGraveDate() })
              setLookup('idle')
            }}>Bury another</button>
          </div>
        </section>
      )}
    </BurialScene>
  )

  return (
    <div className="wrap burial">
      <div>
        <h1>Bury a project</h1>
        <p>You can finally close that tab.</p>
        {via === 'mcp' && <AssistantSetup expanded />}
        <form onSubmit={prepare} onInvalid={event => {
          const details = (event.target as Element).closest('details')
          if (details) details.open = true
        }}>
          <fieldset>
            <div className="field">
              <label htmlFor="project">Project name</label>
              <input className="pixel-input" {...bind('name')} id="project" required
                maxLength={GRAVE_LIMITS.name} placeholder={example.name} />
            </div>
            <div className="field-pair grave-dates">
              <label className="field">Date of birth
                <input className="pixel-input" type="date" {...bind('birthDate')} max={draft.deathDate || '9999-12-31'} />
              </label>
              <label className="field">Date of death
                <input className="pixel-input" type="date" {...bind('deathDate')} min={draft.birthDate} max="9999-12-31" />
              </label>
            </div>
            <div className="field">
              <div className="field-heading">
                <label htmlFor="cause">Cause of death</label>
                <Dice label="cause of death" roll={() => roll('causeOfDeath', causes)} />
              </div>
              <input className="pixel-input" {...bind('causeOfDeath')} id="cause" required
                maxLength={GRAVE_LIMITS.causeOfDeath} placeholder={example.causeOfDeath} />
            </div>
            <div className="field">
              <div className="field-heading">
                <label htmlFor="epitaph">Epitaph</label>
                <Dice label="epitaph" roll={() => roll('epitaph', epitaphs)} />
              </div>
              <textarea className="pixel-textarea" {...bind('epitaph')} id="epitaph" required rows={3}
                maxLength={GRAVE_LIMITS.epitaph} placeholder={example.epitaph} aria-describedby="remaining" />
              <span className="char-counter" id="remaining">{draft.epitaph.length}/{GRAVE_LIMITS.epitaph}</span>
            </div>

            <details>
              <summary>More details <span>Optional</span></summary>
              <label className="field">Project or repo URL
                <input className="pixel-input" type="url" {...bind('url')} maxLength={GRAVE_LIMITS.url} placeholder="https://" />
              </label>
              <label className="field">Tech stack
                <input className="pixel-input" {...bind('techStack')} placeholder="React, SQLite, duct tape" />
              </label>
              <div className="field-pair">
                <label className="field">Buried by
                  <input className="pixel-input" {...bind('submittedBy')} maxLength={GRAVE_LIMITS.submittedBy} placeholder="@yourname" />
                </label>
                <label className="field">GitHub stars
                  <input className="pixel-input" type="number" {...bind('starCount')} min={0} step={1} max={Number.MAX_SAFE_INTEGER} placeholder="0" />
                </label>
              </div>
              {getGitHubRepository(draft.url.trim()) && (
                <button type="button" className="text-link accent" onClick={getStars} disabled={lookup === 'pending'}>
                  {lookup === 'pending' ? 'Checking GitHub…' : 'Get stars from GitHub'}
                </button>
              )}
              {lookup === 'failed' && <p role="alert">Can’t find the star count. Enter it manually or leave it blank.</p>}
            </details>
            {error && <p role="alert">{error}</p>}
            <div className="burial-action">
              <button type="submit" className="pixel-btn" disabled={lookup === 'pending'}>
                <PixelIcon name="spade" size={20} /> Continue to burial
              </button>
              <p>Jev checks for spam. Your grave may go live right away.</p>
            </div>
          </fieldset>
        </form>
        {via !== 'mcp' && <AssistantSetup />}
      </div>

      <aside className="stone-preview" aria-label="Gravestone preview">
        <h2>Live preview</h2>
        <Stone grave={preview} />
      </aside>
    </div>
  )
}
