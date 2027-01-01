// La versione del gioco (docs/TECNICA.md, 8): la mette next.config.ts mentre si costruisce.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import config from '../../next.config'

const version = (settings: Record<string, string | undefined>) => {
  const before = { ...process.env }
  Object.assign(process.env, settings)
  for (const [name, value] of Object.entries(settings)) if (value === undefined) delete process.env[name]
  try {
    return config('phase-production-build').env?.NEXT_PUBLIC_BUILD
  } finally {
    process.env = before
  }
}

test('TECNICA 8: la versione sono i primi sette caratteri del commit, o quella che dice chi costruisce', () => {
  const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8' }).stdout
  assert.match(commit, /^[0-9a-f]{40}\n$/)
  assert.equal(version({ NEXT_PUBLIC_BUILD: undefined }), commit.slice(0, 7))
  assert.equal(version({ NEXT_PUBLIC_BUILD: 'a1b2c3d4e5f6' }), 'a1b2c3d')
})

test('TECNICA 8: dove git non c’è, e nessuno dice la versione, è «dev»', () => {
  assert.equal(version({ NEXT_PUBLIC_BUILD: undefined, PATH: '' }), 'dev')
})
