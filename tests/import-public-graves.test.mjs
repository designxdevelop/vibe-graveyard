import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

const schema = readFileSync(new URL('../migrations/0001_initial_schema.sql', import.meta.url), 'utf8')
const backfill = readFileSync(new URL('../scripts/import-public-graves.sql', import.meta.url), 'utf8')

function database(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(schema)
  return db
}

test('the backfill publishes only the ten selected repositories with no invented respects', t => {
  const db = database(t)
  db.exec(backfill)
  const graves = db.prepare('SELECT * FROM graves ORDER BY url').all()
  assert.deepEqual(graves.map(row => row.url), [
    'austin-thesing/GitCommitGenius',
    'austin-thesing/blocitoff',
    'austin-thesing/bun-video-chat',
    'austin-thesing/font-converter-app',
    'austin-thesing/short-commit-hash-copy',
    'austin-thesing/te-sm-blog',
    'designxdevelop/baseball-bench',
    'designxdevelop/discord-tv-bridge',
    'designxdevelop/electrobun-google-messages',
    'designxdevelop/wiffle-ball-game',
  ].map(repo => 'https://github.com/' + repo))
  for (const row of graves) {
    assert.equal(row.status, 'approved')
    assert.equal(row.respect_count, 0)
    assert.equal(row.death_date, '')
  }
})

test('reruns preserve votes, edits and moderation decisions by ID, repository or name', t => {
  const db = database(t)
  db.exec(backfill)
  db.exec(`
    UPDATE graves SET name = 'Edited', url = '', respect_count = 17 WHERE id = 'baseball-bench';
    UPDATE graves SET id = 'old-id', name = 'Old title', url = upper(url) || '.git/',
      status = 'rejected' WHERE id = 'blocitoff';
    UPDATE graves SET id = 'pending-id', name = '  TE/SM BLOG ', url = '',
      status = 'pending' WHERE id = 'te-sm-blog';
  `)
  const rows = db.prepare('SELECT * FROM graves ORDER BY id')
  const before = rows.all()
  assert.equal(before.find(row => row.id === 'baseball-bench').respect_count, 17)
  assert.equal(before.find(row => row.id === 'old-id').status, 'rejected')
  assert.equal(before.find(row => row.id === 'pending-id').status, 'pending')
  db.exec(backfill)
  assert.deepEqual(rows.all(), before)
})
