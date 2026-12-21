import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Inscription } from '@/lib/memorial'
import { PixelIcon } from './PixelIcon'

type Props = {
  grave: Inscription
  busy: boolean
  error: string
  onBury: () => void
  onEdit: () => void
  children?: ReactNode
}

const duration = 2000
type Trigger = number | 'Enter' | ' ' | 'assistive'

export function BurialScene({ grave, busy, error, onBury, onEdit, children }: Props) {
  const [holding, setHolding] = useState<Trigger | null>(null)
  const [spared, setSpared] = useState(false)
  const active = useRef<Trigger | null>(null)
  const frame = useRef(0)
  const countdown = useRef<HTMLSpanElement>(null)
  const done = Boolean(children)
  const years = [grave.birthDate, grave.deathDate].map(date => date.slice(0, 4) || '?')

  function cancel() {
    if (active.current === null) return
    active.current = null
    cancelAnimationFrame(frame.current)
    setHolding(null)
    setSpared(true)
  }

  useEffect(() => {
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', cancel)
    return () => {
      cancelAnimationFrame(frame.current)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', cancel)
    }
  }, [])

  function start(trigger: Trigger) {
    if (active.current !== null || busy || done) return
    active.current = trigger
    setHolding(trigger)
    setSpared(false)
    const startTime = performance.now()
    function tick() {
      if (active.current === null) return
      const remaining = duration - (performance.now() - startTime)
      if (remaining <= 0) {
        active.current = null
        setHolding(null)
        onBury()
        return
      }
      if (countdown.current) countdown.current.textContent = (Math.ceil(remaining / 100) / 10).toFixed(1) + 's left'
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  return (
    <section className="ceremony" data-phase={done ? 'buried' : busy ? 'saving' : holding !== null ? 'holding' : 'idle'}>
      <div className="plot">
        <p>{done ? 'Rest in pixels' : 'One last push'}</p>
        <h1 tabIndex={-1} autoFocus>{grave.name}</h1>
        <div className="plot-ground" aria-hidden="true">
          <div className="plot-sky" />
          <div className="plot-ghost"><PixelIcon name="ghost" size={48} /></div>
          <div className="plot-stone">
            <strong>RIP</strong>
            <span>{grave.name}</span>
            {years.some(year => year !== '?') && <small>{years.join(' – ')}</small>}
          </div>
        </div>
      </div>
      {children || (
        <div className="burial-controls">
          <button type="button" className="pixel-btn burial-hold" aria-busy={busy} disabled={busy}
            aria-describedby="burial-instructions"
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return
              event.currentTarget.setPointerCapture(event.pointerId)
              start(event.pointerId)
            }}
            onPointerMove={event => {
              if (active.current !== event.pointerId) return
              const box = event.currentTarget.getBoundingClientRect()
              if (event.clientX < box.left || event.clientX > box.right ||
                  event.clientY < box.top || event.clientY > box.bottom) cancel()
            }}
            onLostPointerCapture={event => { if (active.current === event.pointerId) cancel() }}
            onPointerUp={event => { if (active.current === event.pointerId) cancel() }}
            onPointerCancel={cancel}
            onContextMenu={event => event.preventDefault()}
            onBlur={cancel}
            onKeyDown={event => {
              if (event.key === 'Escape') cancel()
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              if (!event.repeat) start(event.key)
            }}
            onKeyUp={event => {
              if (event.key === 'Enter' || event.key === ' ') event.preventDefault()
              if (active.current === event.key) cancel()
            }}
            onClick={event => {
              // Screen readers can activate a button without key or pointer events.
              if (event.detail === 0) active.current === 'assistive' ? cancel() : start('assistive')
            }}>
            <PixelIcon name="spade" size={21} />
            {busy ? 'Digging…' : holding === null ? 'Hold to bury' : holding === 'assistive' ? 'Cancel burial' : 'Let go to cancel'}
          </button>
          <p id="burial-instructions" role="status">
            {busy ? 'Pushing to the afterlife…' : holding !== null ? <span ref={countdown} aria-hidden="true">2.0s left</span>
              : spared ? 'It lives. For now.' : 'Hold for 2 seconds'}
          </p>
          {error && holding === null && <p role="alert">{error}</p>}
          <button type="button" className="text-link" onClick={onEdit} disabled={busy}>Edit inscription</button>
        </div>
      )}
    </section>
  )
}
