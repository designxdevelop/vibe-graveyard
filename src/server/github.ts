import { getGitHubRepository } from '../lib/grave-input.ts'

export async function lookupGitHubStars(url: string, send: typeof fetch = fetch) {
  const repository = typeof url === 'string' && getGitHubRepository(url)
  if (!repository) return { stars: null, error: 'Not a valid GitHub URL' }

  try {
    const response = await send(`https://api.github.com/repos/${repository}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'vibe-graveyard' },
      signal: AbortSignal.timeout(2500),
      redirect: 'manual',
    })
    if (!response.ok) return { stars: null, error: 'Failed to fetch repository data' }
    const { stargazers_count: stars } = await response.json() as { stargazers_count?: unknown }
    if (typeof stars !== 'number' || !Number.isSafeInteger(stars) || stars < 0) {
      return { stars: null, error: 'No star count available' }
    }
    return { stars, error: null }
  } catch {
    return { stars: null, error: 'Failed to connect to GitHub' }
  }
}
