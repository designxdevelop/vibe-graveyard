import { useEffect, useState, type MouseEvent } from 'react'
import { incrementGlobalRespects, payRespects } from '@/server/graves'

/** One shortcut per page. A focused or hovered stone takes priority over the whole cemetery. */
export function useRespectShortcut() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'f' || event.repeat || event.defaultPrevented ||
        event.isComposing || event.altKey || event.metaKey || event.ctrlKey ||
        document.querySelector('dialog[open]') ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]'))) return

      const stone = document.activeElement?.closest('[data-stone]') ?? document.querySelector('[data-stone]:hover')
      const button = stone?.querySelector<HTMLButtonElement>('[data-respect]') ??
        document.querySelector<HTMLButtonElement>('[data-default-respect]')
      button?.click()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

type RespectProps = {
  id?: string
  name?: string
  count: number
  primary?: boolean
  onChange?: (count: number) => void
}

export function PressF({ id, name, count, primary = false, onChange }: RespectProps) {
  const [confirmed, setConfirmed] = useState(count)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [notice, setNotice] = useState('')
  const shown = confirmed + Number(pending)

  useEffect(() => { setConfirmed(count) }, [count])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 1500)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function pay(event: MouseEvent<HTMLButtonElement>) {
    if (pending) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const offscreen = bounds.bottom <= 0 || bounds.top >= window.innerHeight
    setFailed(false)
    setPending(true)
    onChange?.(confirmed + 1)
    try {
      const next = id ? await payRespects({ data: id }) : await incrementGlobalRespects()
      setConfirmed(next.respectCount)
      onChange?.(next.respectCount)
      if (offscreen) setNotice('Respect paid · ' + next.respectCount.toLocaleString('en-US'))
    } catch {
      onChange?.(confirmed)
      setFailed(true)
      if (offscreen) setNotice('Couldn’t save. Try again.')
    } finally {
      setPending(false)
    }
  }

  const action = name ? 'Pay respects to ' + name : 'Pay respects to the whole graveyard'
  return (
    <button type="button" onClick={pay} aria-label={(failed ? 'Retry. ' : '') + action + ' (' + shown + ')'} title={action}
      data-respect="" data-default-respect={primary ? '' : undefined}
      className={'respect' + (primary ? ' respect-full' : '')} aria-busy={pending}>
      <kbd>F</kbd>
      {primary && <span>Pay respects</span>}
      <span className="tally" aria-live="polite">{failed ? 'Retry' : shown.toLocaleString('en-US')}</span>
      {shown > count && <span key={shown} className="rising-f" aria-hidden="true">F</span>}
      {notice && <span className="respect-notice" aria-hidden="true">{notice}</span>}
    </button>
  )
}
