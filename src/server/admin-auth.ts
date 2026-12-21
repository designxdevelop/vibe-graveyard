import { Buffer } from 'node:buffer'
import { nanoid } from 'nanoid'
import { owner, verifyOwner } from './admin-identity'
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { getCookie, getRequest, setResponseHeader } from '@tanstack/react-start/server'
import { getCloudflareEnv } from './db'

const rpID = 'vibegraveyard.rip'
const origin = 'https://' + rpID
const sessionCookie = '__Host-vg-session'
const challengeCookie = '__Host-vg-challenge'
const lifetime = 8 * 60 * 60

type Purpose = 'enroll' | 'login'
type Key = { credential_id: string, public_key: string, counter: number, user_handle: string }
type Challenge = { challenge: string, user_handle: string }

function sameOrigin(request: Request) {
  return request.method === 'POST' && new URL(request.url).origin === origin &&
    request.headers.get('origin') === origin
}

function cookie(name: string, value: string, seconds: number) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`
}

function reply(body: object, status = 200, cookies: string[] = []) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  for (const value of cookies) headers.append('Set-Cookie', value)
  return Response.json(body, { status, headers })
}

async function sessionHash(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Buffer.from(digest).toString('hex')
}

async function authenticated(db: D1Database) {
  const token = getCookie(sessionCookie)
  if (!token) return false
  return !!await db.prepare(`SELECT 1 FROM admin_sessions JOIN admin_passkey USING (credential_id)
    WHERE token_hash = ? AND email = ? AND expires > unixepoch()`)
    .bind(await sessionHash(token), owner).first()
}

// All moderation functions check the session themselves, including direct RPC calls.
export async function requireAdmin() {
  setResponseHeader('Cache-Control', 'private, no-store')
  if (!sameOrigin(getRequest()) || !await authenticated(getCloudflareEnv().DB)) {
    throw new Error('Sign in with your passkey.')
  }
}

async function begin(db: D1Database, purpose: Purpose) {
  const options = purpose === 'enroll'
    ? await generateRegistrationOptions({
        rpID, rpName: 'Vibe Graveyard', userName: owner,
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      })
    : await generateAuthenticationOptions({ rpID, userVerification: 'required' })
  const id = nanoid(43)
  await db.batch([
    db.prepare('DELETE FROM admin_challenges WHERE expires <= unixepoch()'),
    db.prepare('DELETE FROM admin_sessions WHERE expires <= unixepoch()'),
    db.prepare('INSERT INTO admin_challenges (id, challenge, purpose, user_handle, expires) VALUES (?, ?, ?, ?, unixepoch()+300)')
      .bind(id, options.challenge, purpose, 'user' in options ? options.user.id : ''),
  ])
  return reply(options, 200, [cookie(challengeCookie, id, 300)])
}

async function finish(db: D1Database, purpose: Purpose, key: Key | null, response: unknown) {
  const challenge = await db.prepare(`DELETE FROM admin_challenges
    WHERE id = ? AND purpose = ? AND expires > unixepoch() RETURNING challenge, user_handle`)
    .bind(getCookie(challengeCookie) ?? '', purpose).first<Challenge>()
  if (!challenge) return reply({ error: 'Start again to get a fresh challenge.' }, 401)

  const expected = {
    expectedOrigin: origin, expectedRPID: rpID, expectedChallenge: challenge.challenge,
    requireUserVerification: true,
  }
  let credentialId: string
  if (purpose === 'enroll') {
    const result = await verifyRegistrationResponse({
      ...expected, response: response as RegistrationResponseJSON,
    }).catch(() => null)
    if (!result?.verified) return reply({ error: 'Could not verify this passkey.' }, 401)
    const credential = result.registrationInfo.credential
    credentialId = credential.id
    const saved = await db.prepare(`INSERT INTO admin_passkey
      (slot, email, credential_id, user_handle, public_key, counter) VALUES (1, ?, ?, ?, ?, ?)
      ON CONFLICT(slot) DO NOTHING`)
      .bind(owner, credentialId, challenge.user_handle, Buffer.from(credential.publicKey).toString('base64url'), credential.counter).run()
    if (!saved.meta.changes) return reply({ error: 'A passkey is already registered.' }, 409)
  } else {
    const assertion = response as AuthenticationResponseJSON
    if (!key || assertion?.id !== key.credential_id || assertion.response?.userHandle !== key.user_handle) {
      return reply({ error: 'Passkey not recognized.' }, 401)
    }
    const result = await verifyAuthenticationResponse({
      ...expected, response: assertion,
      credential: { id: key.credential_id, publicKey: Buffer.from(key.public_key, 'base64url'), counter: key.counter },
    }).catch(() => null)
    if (!result?.verified) return reply({ error: 'Could not verify this passkey.' }, 401)
    credentialId = key.credential_id
    const updated = await db.prepare('UPDATE admin_passkey SET counter = ? WHERE credential_id = ? AND counter = ?')
      .bind(result.authenticationInfo.newCounter, credentialId, key.counter).run()
    if (!updated.meta.changes) return reply({ error: 'Please sign in again.' }, 401)
  }

  const token = nanoid(43)
  await db.prepare('INSERT INTO admin_sessions (token_hash, credential_id, expires) VALUES (?, ?, unixepoch()+?)')
    .bind(await sessionHash(token), credentialId, lifetime).run()
  return reply({ authenticated: true }, 200, [
    cookie(challengeCookie, '', 0), cookie(sessionCookie, token, lifetime),
  ])
}

export async function adminAuth(request: Request, purpose: Purpose) {
  if (!sameOrigin(request) || request.headers.get('content-type') !== 'application/json') {
    return reply({ error: 'Use the secure admin site.' }, 403)
  }
  const length = Number(request.headers.get('content-length') ?? Infinity)
  if (!Number.isFinite(length) || length > 65536) return reply({ error: 'Invalid request size.' }, 413)
  const { DB, ADMIN_LIMITER } = getCloudflareEnv()
  const body = await request.json<{ action?: string, response?: unknown }>().catch(() => null)
  if (purpose === 'login' && body?.action === 'logout') {
    const token = getCookie(sessionCookie)
    if (token) await DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(await sessionHash(token)).run()
    return reply({ authenticated: false }, 200, [cookie(sessionCookie, '', 0), cookie(challengeCookie, '', 0)])
  }
  if (!ADMIN_LIMITER || !(await ADMIN_LIMITER.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' })).success) {
    return reply({ error: 'Wait a minute and try again.' }, 429)
  }
  if (purpose === 'enroll' && !await verifyOwner(request)) {
    return reply({ error: 'Verify your email with Cloudflare Access first.' }, 403)
  }
  const key = await DB.prepare('SELECT credential_id, user_handle, public_key, counter FROM admin_passkey WHERE email = ?')
    .bind(owner).first<Key>()
  if (purpose === 'login' && body?.action === 'status') {
    return reply({ enrolled: !!key, authenticated: !!key && await authenticated(DB) })
  }
  if (purpose === 'enroll' && key) return reply({ error: 'Already enrolled. Sign in with your passkey.' }, 409)
  if (purpose === 'login' && !key) return reply({ error: 'Set up your passkey first.' }, 409)
  if (body?.action === 'options') return begin(DB, purpose)
  if (body?.action === 'verify') return finish(DB, purpose, key, body.response)
  return reply({ error: 'Invalid operation.' }, 400)
}
