import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Grave } from '@/server/schema'
import { lifespan, type Inscription } from '@/lib/memorial'
import { PixelIcon, type Glyph } from './PixelIcon'
import { PressF } from './PressF'

const carvings: Glyph[] = ['skull', 'cross', 'hourglass', 'bat', 'candle', 'ghost']

// Keep a grave's engraving and silhouette the same on every visit and sort order.
function engraving(id: string) {
  let seed = 0
  for (const char of id) seed = (seed * 31 + char.charCodeAt(0)) >>> 0
  return carvings[seed % carvings.length]
}

function Offerings({ count }: { count: number }) {
  const stems = Math.min(count, 8)
  return (
    <div className="offerings" aria-hidden="true">
      {Array.from({ length: stems }, (_, i) => (
        <svg key={i} viewBox="0 0 12 18" shapeRendering="crispEdges">
          <path d="M5 18V6h2v12H5Zm2-5v-2h2V9h3v2h-2v2H7ZM5 15H2v-2H0v-2h3v2h2Z" fill="#67954d" />
          <path d="M4 0h4v2h2v4H8v2H4V6H2V2h2Z" fill="currentColor" />
          <path d="M5 3h2v2H5Z" fill="#1e441b" />
        </svg>
      ))}
    </div>
  )
}

type StoneProps = {
  grave: Inscription & { id?: string }
  count?: number
  children?: ReactNode
  linked?: boolean
}

export function Stone({ grave, count = 0, children, linked }: StoneProps) {
  const sigil = engraving(grave.id ?? 'preview')
  const dates = lifespan(grave)
  const title = linked && grave.id ? (
    <Link to="/grave/$id" params={{ id: grave.id }} className="grave-link">{grave.name}</Link>
  ) : grave.name

  return (
    <article className={'stone stone-' + sigil + (count >= 30 ? ' haunted' : '')} data-stone="">
      <div className="stone-cap" aria-hidden="true">
        <PixelIcon name={sigil} size={34} />
      </div>
      <div className="stone-body">
        <h2>{title}</h2>
        {dates && <p className="life">{dates}</p>}
        <p className="epitaph">“{grave.epitaph}”</p>
        <div className="cause"><span>Cause of death</span>{grave.causeOfDeath}</div>
        {children}
      </div>
      <Offerings count={count} />
    </article>
  )
}

export function Gravestone({ grave }: { grave: Grave }) {
  const [count, setCount] = useState(grave.respectCount)
  useEffect(() => { setCount(grave.respectCount) }, [grave.respectCount])
  return (
    <Stone grave={grave} linked count={count}>
      <div className="stone-actions">
        <PressF id={grave.id} count={grave.respectCount} name={grave.name} onChange={setCount} />
        <span className="visit">Visit <PixelIcon name="arrow" size={14} /></span>
      </div>
    </Stone>
  )
}
