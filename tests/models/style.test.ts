// Lo stile dei modelli è un file di numeri, art/style.py. In Python un nome scritto due volte nella stessa tabella non dà errore:
// vale il secondo, e i modelli che usavano il primo cambiano al primo rifacimento, senza che nessuno l'abbia chiesto (M20).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT } from '../../scripts/models/catalog'

/** I nomi scritti due volte, tabella per tabella. In `a, b = 1, 2` i nomi sono due. */
function twice(code: string): string[] {
  const seen = new Set<string>(), out: string[] = []
  let table = ''
  for (const line of code.split('\n')) {
    table = /^class (\w+)/.exec(line)?.[1] ?? table
    for (const name of /^ {4}([a-z]\w*(?:, *[a-z]\w*)*) *=(?!=)/.exec(line)?.[1]?.split(/, */) ?? []) {
      const full = `${table}.${name}`
      if (seen.has(full)) out.push(full)
      seen.add(full)
    }
  }
  return seen.size > 90 ? out : ['le tabelle non si leggono più']
}

test('M20: nello stile nessun nome sta due volte nella stessa tabella', () => {
  const style = readFileSync(path.join(ROOT, 'art/style.py'), 'utf8')
  assert.deepEqual(twice(style), [])
  assert.deepEqual(twice(style.replace('    card = 0.007', '    board = 0.007')), ['fixtures.board'])
})
