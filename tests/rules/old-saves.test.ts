// Le partite messe da parte da `npm run saves:freeze`, un gruppo per ogni formato (docs/tecnica/salvataggi.md, 3). Se una non si apre più, lo
// stato è cambiato senza la sua conversione, o una conversione è sbagliata: il file non si tocca e non si rifà, si corregge il codice.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { measuresNow, type Measures } from '../../scripts/rules/play/frozen'
import { advance, check, FORMAT, pack, unpack, type SavedGame } from '../../src/rules'

const FOLDER = path.resolve(import.meta.dirname, '../saves'), HOUR = 60_000
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(FOLDER, file), 'utf8')) as T
const kept = readdirSync(FOLDER).map((file) => ({ file, name: file.split('.')[0], format: Number(/\.format-(\d+)\.json$/.exec(file)?.[1]) }))
const games = kept.filter(({ name }) => name !== 'catalog'), measures = kept.filter(({ name }) => name === 'catalog')

test('salvataggi, 3 e PA-119: ogni partita messa da parte si apre con i suoi conti, va avanti di un giorno e si salva di nuovo', () => {
  for (const { file, format } of games) {
    const saved = read<SavedGame>(file)
    assert.equal(saved.format, format, `${file}: il numero nel nome non è quello dentro`)
    const state = unpack(saved)
    assert.deepEqual(pack(state).totals, saved.totals, file)
    // non subito: un gesto già cominciato è come lo si faceva allora, e finisce così (ME-104)
    for (const start = state.now; state.now < start + 24 * HOUR;) {
      advance(state, state.now + HOUR)
      assert.deepEqual(check(state), [], `${file}, dopo ${(state.now - start) / HOUR} ore`)
    }
    assert.equal(unpack(JSON.parse(JSON.stringify(pack(state))) as SavedGame).now, state.now, file)
  }
})

test('salvataggi, 3: di ogni formato già uscito ci sono le partite, anche quelle a metà di qualcosa, e le misure', () => {
  assert.ok(Math.max(...kept.map(({ format }) => format)) <= FORMAT)
  for (let format = 1; format < Math.max(FORMAT, 2); format++) {
    const names = games.filter((game) => game.format === format).map(({ name }) => name)
    for (const name of ['first-day', 'first-delivery', 'serving', 'nobody-serves', 'storing', 'building', 'next-night']) assert.ok(names.includes(name), `formato ${format}: manca ${name}`)
    assert.ok(measures.some((one) => one.format === format), `formato ${format}: mancano le misure, npm run saves:freeze`)
  }
})

// i numeri: un arredo grande com'era, un collo con gli stessi pezzi, e in ogni ripiano almeno i pezzi di allora
test('salvataggi, 3: le misure di arredi e prodotti già usciti non cambiano senza una conversione', () => {
  const last = measures.toSorted((a, b) => b.format - a.format)[0], then = read<Measures>(last.file), now = JSON.parse(JSON.stringify(measuresNow())) as Measures
  const why = 'in qualche partita c’è già: serve una conversione (docs/tecnica/salvataggi.md, 3)'
  assert.ok(Object.keys(then.furniture).length >= 20 && Object.keys(then.crates).length >= 20)
  for (const [id, was] of Object.entries(then.furniture)) assert.deepEqual(now.furniture[id], was, `${id}: ${why}`)
  for (const [id, was] of Object.entries(then.crates)) assert.equal(now.crates[id], was, `un collo di ${id}: ${why}`)
  for (const [model, goods] of Object.entries(then.holds)) for (const [id, was] of Object.entries(goods)) {
    assert.ok((now.holds[model]?.[id] ?? 0) >= was, `${id} in ${model}, ce ne stavano ${was}: ${why}`)
  }
})
