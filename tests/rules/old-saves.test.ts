// Le partite messe da parte (docs/tecnica/salvataggi.md, 3): ogni file di tests/saves/ è stato scritto da un gioco di prima, e non si tocca
// più. Le partite pronte le scrive `npm run saves:freeze`; le altre sei sono state fermate il 27 dicembre 2026 nei momenti più scomodi: con
// un collo in mano, con la fila alla cassa, di notte con gente dentro, mentre si chiude.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { FORMAT, advance, check, pack, unpack, type SavedGame } from '../../src/rules'
import { totalsOf } from '../../src/rules/saves/pack'
import { sound } from './shop'

const folder = path.resolve(import.meta.dirname, '../saves'), HOUR = 60_000
const files = readdirSync(folder).filter((name) => name.endsWith('.json')).sort()
const read = (name: string): SavedGame => JSON.parse(readFileSync(path.join(folder, name), 'utf8')) as SavedGame

test('PA-119: ogni partita salvata da un gioco di prima si apre con i suoi totali, si risalva con il formato di adesso e va avanti di un giorno', () => {
  assert.ok(files.length >= 13, `solo ${files.length}`)
  for (const name of files) {
    const saved = read(name), state = unpack(saved)
    assert.match(name, new RegExp(`\\.format-${saved.format}\\.json$`))
    assert.deepEqual(totalsOf(state), saved.totals, name)
    assert.equal(pack(state).format, FORMAT)
    for (let hour = 0; hour < 24; hour++) {
      advance(state, state.now + HOUR)
      assert.deepEqual(check(state), [], `${name}, dopo ${hour + 1} ore`)
    }
    sound(unpack(JSON.parse(JSON.stringify(pack(state))) as SavedGame))
  }
})
