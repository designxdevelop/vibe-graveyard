import { Link, useRouterState } from '@tanstack/react-router'
import { PixelIcon } from './PixelIcon'

export function Header() {
  const path = useRouterState({ select: state => state.location.pathname })
  if (path === '/') return null

  return (
    <header className="site-header wrap">
      <Link to="/" className="wordmark">
        <PixelIcon name="skull" size={26} />
        Vibe Graveyard
      </Link>
      {path === '/submit' ? (
        <Link to="/" className="text-link">Back to graves</Link>
      ) : (
        <Link to="/submit" className="text-link accent"><PixelIcon name="spade" /> Bury yours</Link>
      )}
    </header>
  )
}
