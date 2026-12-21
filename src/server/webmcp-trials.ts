import { publicPage } from '../lib/webmcp-register.ts'

// Public, first-party WebMCP tokens. Each browser validates its own token.
// Chrome expires 2027-05-25 00:00 UTC. Edge expires 2027-02-04 07:31 UTC.
const chrome = 'Aio20KTralPLxPt0HuNknIoa3FqdBQR5MEOWZnPNcvIAN8yw7qM9agGsMNw7WZCf778/E3tqgeRcD8BjW2ZATQgAAABReyJvcmlnaW4iOiJodHRwczovL3ZpYmVncmF2ZXlhcmQucmlwOjQ0MyIsImZlYXR1cmUiOiJXZWJNQ1AiLCJleHBpcnkiOjE4MTEyMDMyMDB9'
const edge = 'AzP49+WpYNNhC3noT3erVrj/K1TkNylrYfb/KGI+siOpIs+6psxPPbVg4OEEnIgyBanGaViPYvxP3aDb+jnccLsAAABReyJvcmlnaW4iOiJodHRwczovL3ZpYmVncmF2ZXlhcmQucmlwOjQ0MyIsImZlYXR1cmUiOiJXZWJNQ1AiLCJleHBpcnkiOjE4MDE3MjYyNjZ9'

export function webMcpTrialHeaders(url: URL) {
  if (url.origin !== 'https://vibegraveyard.rip' || !publicPage(url.pathname)) return
  return { 'Origin-Trial': [chrome, edge].join(', ') }
}
