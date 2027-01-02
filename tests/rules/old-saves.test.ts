// Le partite messe da parte da `npm run saves:freeze`, un gruppo per ogni formato (docs/tecnica/salvataggi.md, 3). Se una non si apre più, lo
// stato è cambiato senza la sua conversione, o una conversione è sbagliata: il file non si tocca e non si rifà, si corregge il codice.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { measuresNow, type Measures } from '../../scripts/rules/play/frozen'
import { FURNITURE, PRODUCTS, STEP, isBuilt } from '../../src/catalog'
import { advance, check, FORMAT, pack, unpack, type SavedGame, type State } from '../../src/rules'

const FOLDER = path.resolve(import.meta.dirname, '../saves'), MINUTE = 1_000, HOUR = 60 * MINUTE
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(FOLDER, file), 'utf8')) as T
const kept = readdirSync(FOLDER).map((file) => ({ file, name: file.split('.')[0], format: Number(/\.format-(\d+)\.json$/.exec(file)?.[1]) }))
/** Come fa il gioco a ogni salvataggio: ciò che si scrive si riapre subito, con i controlli ⛔. */
const saveAndOpen = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))) as SavedGame)
const games = kept.filter(({ name }) => name !== 'catalog'), measures = kept.filter(({ name }) => name === 'catalog')

test('salvataggi, 3 e PA-119: ogni partita messa da parte si apre con i suoi conti, si salva a ogni passo, va avanti di un giorno e si salva di nuovo', () => {
  for (const { file, format } of games) {
    const saved = read<SavedGame>(file)
    assert.equal(saved.format, format, `${file}: il numero nel nome non è quello dentro`)
    const state = unpack(saved)
    assert.deepEqual(pack(state).totals, saved.totals, file)
    // un gesto già cominciato è come lo si faceva allora, e finisce così (ME-104). Il gioco però salva in qualunque istante: qui i controlli
    // che si rifanno a ogni salvataggio, a ogni passo del primo minuto; quelli completi, che girano solo in sviluppo, dopo un'ora
    for (const start = state.now; state.now < start + MINUTE; advance(state, state.now + STEP)) assert.equal(saveAndOpen(state).now, state.now, `${file}, a ${state.now - start}`)
    for (const start = state.now; state.now < start + 24 * HOUR;) {
      advance(state, state.now + HOUR)
      assert.deepEqual(check(state), [], `${file}, dopo ${(state.now - start) / HOUR} ore`)
    }
    assert.equal(saveAndOpen(state).now, state.now, file)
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

// senza le sue misure, un arredo o un prodotto potrebbe cambiare nelle partite di chi ce l'ha già, e la prova qui sotto non lo vedrebbe
test('salvataggi, 3: ogni arredo e ogni prodotto già nel gioco ha le sue misure fra le ultime messe da parte', () => {
  const last = measures.toSorted((a, b) => b.format - a.format)[0], then = read<Measures>(last.file)
  const missing = [...FURNITURE.filter((one) => isBuilt(one) && !(one.id in then.furniture)), ...PRODUCTS.filter((one) => isBuilt(one) && !(one.id in then.crates))]
  assert.deepEqual(missing.map(({ id }) => id), [], `in ${last.file} mancano: npm run saves:freeze`)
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
