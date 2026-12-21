import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { verifyOwner } from '../src/server/admin-identity.ts'

const email = 'austin@designxdevelop.com'
const enrollment = 'https://vibegraveyard.rip/admin/enroll'

test('enrollment requires an unexpired signed Access app assertion for this app and owner', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const keys = createLocalJWKSet({ keys: [{ ...await exportJWK(publicKey), kid: 'test' }] })
  const now = Math.floor(Date.now() / 1000)
  const claims = {
    email, type: 'app', sub: 'test-account', iat: now, exp: now + 300,
    aud: ['b471196f4143fbfa16dd2cdab9b1bfdd30d18f333bdc55df5b4728d2c4bd3cca'],
    iss: 'https://designxdevelop.cloudflareaccess.com',
  }
  const verify = async (fields, key = privateKey) => {
    const headers = new Headers({ 'Cf-Access-Authenticated-User-Email': email })
    if (fields) {
      const token = await new SignJWT({ ...claims, ...fields })
        .setProtectedHeader({ alg: 'RS256', kid: 'test' }).sign(key)
      headers.set('Cf-Access-Jwt-Assertion', token)
    }
    return verifyOwner(new Request(enrollment, { headers }), keys)
  }
  assert.equal(await verify({}), true)
  for (const fields of [null, { email: 'other@designxdevelop.com' }, { type: 'org' },
    { aud: 'other' }, { iss: 'https://other.invalid' }, { exp: now - 1 }, { sub: '' }]) {
    assert.equal(await verify(fields), false)
  }
  assert.equal(await verify({}, (await generateKeyPair('RS256')).privateKey), false)
})

test('the database allows only one owner credential and removes its sessions on reset', () => {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(readFileSync(new URL('../migrations/0002_admin_passkey.sql', import.meta.url), 'utf8'))
    const enroll = db.prepare("INSERT INTO admin_passkey VALUES (?, ?, ?, 'handle', 'key', 0)")
    assert.throws(() => enroll.run(1, 'other@example.org', 'x'))
    enroll.run(1, email, 'a')
    assert.throws(() => enroll.run(1, email, 'b'))
    assert.throws(() => enroll.run(2, email, 'b'))
    db.exec("INSERT INTO admin_sessions VALUES ('hash', 'a', unixepoch()+3600)")
    db.exec("DELETE FROM admin_passkey WHERE slot = 1")
    assert.equal(db.prepare('SELECT count(*) AS n FROM admin_sessions').get().n, 0)
  } finally {
    db.close()
  }
})
