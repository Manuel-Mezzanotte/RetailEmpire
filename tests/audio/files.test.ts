// I file dei suoni (AS-109, AS-119): ci sono tutti, con il loro originale, e pesano poco. Come suonano lo giudica Manuel in `/dev/sounds`.
import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileOf } from '../../src/audio/files'
import { WAYS } from '../../src/audio/mixer'
import { CROWDS, SOUNDS } from '../../src/shared/sounds'

const ROOT = path.resolve(import.meta.dirname, '../..'), names = (folder: string, kind: string): string[] => readdirSync(path.join(ROOT, folder)).filter((file) => file.endsWith(kind)).map((file) => file.slice(0, -kind.length)).sort()

test('AS-109, AS-119: ogni suono del gioco ha i suoi file, ogni file il suo originale senza perdita, e insieme pesano meno di due megabyte', () => {
  const wanted = [...SOUNDS.flatMap((name) => Array.from({ length: WAYS[name].takes }, (_, take) => fileOf(name, take))), ...CROWDS].sort()
  assert.equal(wanted.length, 34)
  assert.deepEqual(names('public/sounds', '.ogg'), wanted)
  assert.deepEqual(names('art/sounds', '.flac'), wanted)
  const weight = wanted.reduce((sum, name) => sum + statSync(path.join(ROOT, 'public/sounds', `${name}.ogg`)).size, 0)
  assert.ok(weight < 2 * 1024 * 1024, `${weight} byte`)
})
