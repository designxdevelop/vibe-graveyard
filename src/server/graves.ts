import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { and, eq, desc, sql } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { getCloudflareEnv, getDb, getEnv } from './db'
import { lookupGitHubStars } from './github'
import { moderateSubmission } from './grave-moderation'
import { validateEdit, validateSubmission } from './grave-validation'
import { graves, globalStats, ghostHunterScores, type Grave } from './schema'

function approvedGrave(id: string) {
  return and(eq(graves.id, id), eq(graves.status, 'approved'))
}

function requireAdmin(password: string) {
  const expected = getEnv('ADMIN_PASSWORD')
  if (!expected || password !== expected) throw new Error('Unauthorized')
}

// Get approved graves with pagination
export const getGraves = createServerFn({ method: 'GET' })
  .validator((data?: { limit?: number; offset?: number; sort?: 'recent' | 'respects' }) => data || {})
  .handler(async ({ data }) => {
    const db = getDb()
    const limit = Math.min(24, Math.max(1, Math.trunc(data?.limit || 6)))
    const offset = Math.max(0, Math.trunc(data?.offset || 0))

    // Get total count
    const countResult = await db
      .select({ count: sql<number>`count(*)`, stars: sql<number>`coalesce(sum(${graves.starCount}), 0)` })
      .from(graves)
      .where(eq(graves.status, 'approved'))
    const total = Number(countResult[0]?.count ?? 0)

    // Get paginated results
    const results = await db
      .select()
      .from(graves)
      .where(eq(graves.status, 'approved'))
      .orderBy(...(data?.sort === 'respects' ? [desc(graves.respectCount)] : []), desc(graves.createdAt), desc(graves.id))
      .limit(limit)
      .offset(offset)

    const hasMore = offset + results.length < total

    return { graves: results, hasMore, total, stars: countResult[0]?.stars ?? 0 }
  })

export const getGlobalRespects = createServerFn({ method: 'GET' }).handler(async () => {
  const db = getDb()
  const result = await db
    .select({ respectCount: globalStats.respectCount })
    .from(globalStats)
    .where(eq(globalStats.id, 'global'))

  return result[0]?.respectCount ?? 0
})

export const incrementGlobalRespects = createServerFn({ method: 'POST' })
  .handler(async () => {
    const db = getDb()
    const updatedAt = new Date().toISOString()
    const result = await db
      .insert(globalStats)
      .values({ id: 'global', respectCount: 1, updatedAt })
      .onConflictDoUpdate({
        target: globalStats.id,
        set: { respectCount: sql`${globalStats.respectCount} + 1`, updatedAt },
      })
      .returning({ respectCount: globalStats.respectCount })

    return { respectCount: result[0]?.respectCount ?? 0 }
  })

// Get a single grave by ID
export const getGrave = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const db = getDb()
    const result = await db.select().from(graves).where(approvedGrave(id))
    return result[0] || null
  })

// Limit paid checks at the edge. The visitor's IP stays out of both D1 and Jev.
async function reviewSubmission(data: ReturnType<typeof validateSubmission>) {
  const { SUBMISSION_LIMITER, TYPESAFE_API_KEY } = getCloudflareEnv()
  if (!SUBMISSION_LIMITER) return 'pending'
  try {
    const key = getRequestHeader('cf-connecting-ip') || 'unknown'
    const { success } = await SUBMISSION_LIMITER.limit({ key })
    if (!success) return 'rate-limited'
  } catch {
    console.warn('Submission limiter unavailable, queued for review')
    return 'pending'
  }
  return moderateSubmission(data, TYPESAFE_API_KEY)
}

export const submitGrave = createServerFn({ method: 'POST' })
  .validator(validateSubmission)
  .handler(async ({ data }) => {
    const db = getDb()
    const decision = await reviewSubmission(data)
    if (decision === 'rate-limited') return { status: decision } as const

    // Check for reposts in the write itself so concurrent submissions cannot
    // publish twice or bypass a previous moderator decision.
    const status = decision === 'approved' ? sql`CASE WHEN EXISTS (
      SELECT 1 FROM graves
      WHERE (lower(name) = lower(${data.name}) AND lower(epitaph) = lower(${data.epitaph}))
         OR (${data.url} <> '' AND lower(rtrim(url, '/')) = lower(rtrim(${data.url}, '/')))
    ) THEN 'pending' ELSE 'approved' END` : 'pending'
    const [saved] = await db.insert(graves).values({
      id: nanoid(),
      name: data.name,
      url: data.url,
      birthDate: data.birthDate,
      deathDate: data.deathDate,
      causeOfDeath: data.causeOfDeath,
      epitaph: data.epitaph,
      techStack: JSON.stringify(data.techStack),
      starCount: data.starCount,
      submittedBy: data.submittedBy || null,
      status,
      createdAt: new Date().toISOString(),
    }).returning({ id: graves.id, status: graves.status })
    return saved.status === 'approved'
      ? { status: 'approved', id: saved.id } as const
      : { status: 'pending' } as const
  })

// Admin: Get pending graves
export const getPendingGraves = createServerFn({ method: 'POST' })
  .validator((password: string) => password)
  .handler(async ({ data: password }) => {
    requireAdmin(password)
    const db = getDb()
    return db
      .select()
      .from(graves)
      .where(eq(graves.status, 'pending'))
      .orderBy(desc(graves.createdAt))
  })

// Admin: Get all graves (including approved)
export const getAllGraves = createServerFn({ method: 'POST' })
  .validator((password: string) => password)
  .handler(async ({ data: password }) => {
    requireAdmin(password)
    const db = getDb()
    return db
      .select()
      .from(graves)
      .orderBy(desc(graves.createdAt))
  })

// Admin: Delete a grave
export const deleteGrave = createServerFn({ method: 'POST' })
  .validator((data: { id: string; password: string }) => data)
  .handler(async ({ data }) => {
    requireAdmin(data.password)
    const db = getDb()
    await db.delete(graves).where(eq(graves.id, data.id))
    return { success: true }
  })

// Admin: approve/reject pending graves or pull a live grave back into review.
export const moderateGrave = createServerFn({ method: 'POST' })
  .validator(
    (data: { id: string; status: Grave['status']; password: string }) =>
      data
  )
  .handler(async ({ data }) => {
    requireAdmin(data.password)
    if (data.status !== 'approved' && data.status !== 'rejected' && data.status !== 'pending') {
      throw new Error('Invalid moderation status')
    }
    const db = getDb()
    const [updated] = await db
      .update(graves)
      .set({ status: data.status })
      .where(and(eq(graves.id, data.id), eq(graves.status, data.status === 'pending' ? 'approved' : 'pending')))
      .returning({ id: graves.id })
    if (!updated) throw new Error('Submission has changed. Refresh and try again.')

    return { success: true }
  })

// Admin: Update a grave's details
export const updateGrave = createServerFn({ method: 'POST' })
  .validator(validateEdit)
  .handler(async ({ data }) => {
    requireAdmin(data.password)
    const db = getDb()
    // Commit edits and approval together so an invalid edit can never publish the old draft.
    const [grave] = await db
      .update(graves)
      .set({
        ...data.updates,
        techStack: JSON.stringify(data.updates.techStack),
        status: data.approve ? 'approved' : undefined,
      })
      .where(and(eq(graves.id, data.id), data.approve ? eq(graves.status, 'pending') : undefined))
      .returning()
    if (!grave) throw new Error('Submission has changed. Refresh and try again.')
    return { success: true, grave }
  })

// Helper to parse tech stack from stored JSON
export function parseTechStack(grave: Grave): string[] {
  try {
    const values: unknown = JSON.parse(grave.techStack)
    return Array.isArray(values) ? values.filter(value => typeof value === 'string') : []
  } catch {
    return []
  }
}

// Pay respects to a grave (increment respect count)
export const payRespects = createServerFn({ method: 'POST' })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    const db = getDb()
    const result = await db
      .update(graves)
      .set({ respectCount: sql`${graves.respectCount} + 1` })
      .where(approvedGrave(id))
      .returning({ respectCount: graves.respectCount })

    if (!result[0]) throw new Error('Grave not found')
    return result[0]
  })

// Fetch GitHub stars from a repo URL
export const fetchGitHubStars = createServerFn({ method: 'POST' })
  .validator((url: string) => url)
  .handler(({ data: url }) => lookupGitHubStars(url))

// Ghost Hunter Leaderboard
const MAX_LEADERBOARD_ENTRIES = 10

export const getGhostHunterLeaderboard = createServerFn({ method: 'GET' })
  .handler(async () => {
    const db = getDb()
    const results = await db
      .select()
      .from(ghostHunterScores)
      .orderBy(desc(ghostHunterScores.score))
      .limit(MAX_LEADERBOARD_ENTRIES)
    
    return results
  })

export const submitGhostHunterScore = createServerFn({ method: 'POST' })
  .validator((data: { name: string; score: number }) => data)
  .handler(async ({ data }) => {
    const db = getDb()
    // Validate name (1-10 chars, alphanumeric)
    const name = data.name.trim().toUpperCase().slice(0, 10)
    if (!name || !/^[A-Z0-9]+$/.test(name)) {
      throw new Error('Invalid name')
    }
    
    // Validate score (positive integer, reasonable max)
    if (!Number.isInteger(data.score) || data.score < 0 || data.score > 99999) {
      throw new Error('Invalid score')
    }

    // Check if this score qualifies for leaderboard
    const currentScores = await db
      .select()
      .from(ghostHunterScores)
      .orderBy(desc(ghostHunterScores.score))
      .limit(MAX_LEADERBOARD_ENTRIES)
    
    const qualifies = currentScores.length < MAX_LEADERBOARD_ENTRIES || 
      data.score > (currentScores[currentScores.length - 1]?.score ?? 0)
    
    if (!qualifies) {
      return { success: false, message: 'Score does not qualify for leaderboard' }
    }

    // Insert new score
    await db.insert(ghostHunterScores).values({
      id: nanoid(),
      name,
      score: data.score,
      createdAt: new Date().toISOString(),
    })

    // If we have more than max entries, delete the lowest
    if (currentScores.length >= MAX_LEADERBOARD_ENTRIES) {
      const allScores = await db
        .select()
        .from(ghostHunterScores)
        .orderBy(desc(ghostHunterScores.score))
      
      const toDelete = allScores.slice(MAX_LEADERBOARD_ENTRIES)
      for (const score of toDelete) {
        await db.delete(ghostHunterScores).where(eq(ghostHunterScores.id, score.id))
      }
    }

    // Return updated leaderboard
    const leaderboard = await db
      .select()
      .from(ghostHunterScores)
      .orderBy(desc(ghostHunterScores.score))
      .limit(MAX_LEADERBOARD_ENTRIES)
    
    return { success: true, leaderboard }
  })

export const checkGhostHunterHighScore = createServerFn({ method: 'GET' })
  .validator((score: number) => score)
  .handler(async ({ data: score }) => {
    const db = getDb()
    const currentScores = await db
      .select()
      .from(ghostHunterScores)
      .orderBy(desc(ghostHunterScores.score))
      .limit(MAX_LEADERBOARD_ENTRIES)
    
    const qualifies = currentScores.length < MAX_LEADERBOARD_ENTRIES || 
      score > (currentScores[currentScores.length - 1]?.score ?? 0)
    
    return { qualifies, minScore: currentScores[currentScores.length - 1]?.score ?? 0 }
  })
