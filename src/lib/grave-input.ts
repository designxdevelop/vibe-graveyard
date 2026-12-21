export const GRAVE_LIMITS = {
  name: 80,
  causeOfDeath: 120,
  epitaph: 200,
  url: 2048,
  submittedBy: 80,
  techItems: 30,
  techItem: 48,
} as const

function projectUrl(value: string): URL | null {
  // URL alone also accepts shorthand like "https:example.com" and strips tabs.
  if (value.length > GRAVE_LIMITS.url || !/^https?:\/\/[^/?#]/i.test(value) || /[\s\\]/.test(value)) {
    return null
  }
  try {
    const url = new URL(value)
    return url.hostname && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}

export function isProjectUrl(value: string): boolean {
  return projectUrl(value) !== null
}

export function getGitHubRepository(value: string): string | null {
  const url = projectUrl(value)
  if (!url || !/^(www\.)?github\.com$/.test(url.hostname)) return null
  const [, owner, name] = url.pathname.split('/')
  const repo = name?.replace(/\.git$/i, '')
  if (!owner || !repo || !/^[a-z0-9-]+$/i.test(owner) || !/^[a-z0-9._-]+$/i.test(repo)) return null
  return `${owner}/${repo}`
}

export function localGraveDate(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function isGraveDate(value: string): boolean {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false
  // Reject impossible dates that Date silently rolls into the following month.
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
