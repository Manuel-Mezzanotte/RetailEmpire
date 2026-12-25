// Il database di sviluppo ha la password scritta nel progetto: si raggiunge solo da questo Mac (docs/TECNICA.md, 17).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

test('TECNICA 17: ogni porta aperta da compose.yaml risponde solo a questo computer', () => {
  const lines = readFileSync(path.resolve(import.meta.dirname, '../../compose.yaml'), 'utf8').split('\n')
  const ports = lines.flatMap((line, at) => {
    if (!/^\s+ports:\s*$/.test(line)) return []
    const rest = lines.slice(at + 1)
    return rest.slice(0, rest.findIndex((next) => !/^\s+- /.test(next))).map((next) => next.replace(/^\s+- /, ''))
  })
  assert.ok(ports.length > 0, 'non trovo le porte: compose.yaml è scritto in un altro modo')
  for (const port of ports) assert.match(port, /^'127\.0\.0\.1:/, port)
})
