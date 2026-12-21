import assert from 'node:assert/strict'
import test from 'node:test'
import { getGitHubRepository, GRAVE_LIMITS, localGraveDate } from '../src/lib/grave-input.ts'
import { validateEdit, validateSubmission } from '../src/server/grave-validation.ts'

const grave = { name: 'Draft', causeOfDeath: 'Renamed', epitaph: 'The domain went first.' }

test('three fields make a database-ready submission without allowing public approval', () => {
  assert.deepEqual(validateSubmission({ ...grave, name: ' Draft ', status: 'approved' }), {
    ...grave, url: '', birthDate: '', deathDate: '', techStack: [], starCount: null,
  })
})

test('required text must be present, nonblank and within the form limits', () => {
  for (const key of Object.keys(grave)) {
    for (const invalid of [undefined, ' \n ', 'A'.repeat(GRAVE_LIMITS[key] + 1)]) {
      assert.throws(() => validateSubmission({ ...grave, [key]: invalid }))
    }
  }
})

test('only absolute HTTP(S) links without credentials are accepted', () => {
  for (const url of ['https://example.test/path', 'http://example.test:8080?a=1']) {
    assert.equal(validateSubmission({ ...grave, url }).url, url)
  }
  for (const url of ['example.test', 'ftp://example.test', 'https:example.test', 'https:///example.test',
    'https://name:pass@example.test', 'https://example.test/path with spaces', 'https://example.test/' + 'x'.repeat(2048)]) {
    assert.throws(() => validateSubmission({ ...grave, url }))
  }
})

test('GitHub lookups use the repository path only on GitHub URLs', () => {
  assert.equal(getGitHubRepository('https://github.com/abc/demo.git?tab=readme'), 'abc/demo')
  assert.equal(getGitHubRepository('https://github.com/abc/demo/tree/main'), 'abc/demo')
  assert.equal(getGitHubRepository('https://example.test/github.com/abc/demo'), null)
  assert.equal(getGitHubRepository('https://github.com/abc'), null)
})

test('date inputs use the local calendar day at both ends of the day', () => {
  assert.equal(localGraveDate(new Date(2026, 0, 1, 0, 1)), '2026-01-01')
  assert.equal(localGraveDate(new Date(2026, 11, 31, 23, 59)), '2026-12-31')
})

test('either date may be absent, but supplied dates must exist and be in order', () => {
  const birthDate = '2024-02-29'
  assert.equal(validateSubmission({ ...grave, birthDate }).birthDate, birthDate)
  assert.equal(validateSubmission({ ...grave, deathDate: birthDate }).deathDate, birthDate)
  assert.doesNotThrow(() => validateSubmission({ ...grave, birthDate, deathDate: birthDate }))
  for (const deathDate of ['0000-01-01', '2026-02-29', '2025-04-31', '2024-02-28', '2027-01', 'tomorrow']) {
    assert.throws(() => validateSubmission({ ...grave, birthDate, deathDate }))
  }
})

test('optional details preserve zero stars, trim whitespace and enforce limits', () => {
  const result = validateSubmission({ ...grave, starCount: 0, submittedBy: ' Jo ', techStack: [' TS '] })
  assert.equal(result.starCount, 0)
  assert.equal(result.submittedBy, 'Jo')
  assert.deepEqual(result.techStack, ['TS'])
  for (const invalid of [
    { starCount: -1 }, { starCount: 1.5 }, { starCount: Number.MAX_SAFE_INTEGER + 1 },
    { submittedBy: 'A'.repeat(GRAVE_LIMITS.submittedBy + 1) },
    { techStack: Array(GRAVE_LIMITS.techItems + 1).fill('TS') },
    { techStack: ['A'.repeat(GRAVE_LIMITS.techItem + 1)] },
  ]) assert.throws(() => validateSubmission({ ...grave, ...invalid }))
})

test('edits allow clearing optional values and must pass validation before approval', () => {
  const updates = validateSubmission(grave)
  const edit = { id: 'test', updates }
  assert.deepEqual(validateEdit(edit), { ...edit, approve: false })
  for (const invalid of [{ name: ' ' }, { url: 'not-a-url' }, { birthDate: '2026-03-01', deathDate: '2026-02-01' }]) {
    assert.throws(() => validateEdit({ ...edit, approve: true, updates: { ...updates, ...invalid } }))
  }
})
