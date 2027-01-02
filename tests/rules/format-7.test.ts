// Dal formato 6 al 7 (docs/tecnica/salvataggi.md, 3): l'edificio cresce a porzioni, e di ogni casella comprata si tiene il prezzo. Chi giocava prima
// non ne aveva comprata nessuna: il lotto, le stanze, i muri e le tinte sono quelli di prima, casella per casella.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { check, snapshot, unpack, type SavedGame, type State } from '../../src/rules'
import { fromRuns } from '../../src/rules/plan/cells'
import { rows } from '../../src/rules/saves/columns'
import { cellNumber, lot } from '../../src/shared/basics'
import { must } from './shop'

const FOLDER = path.resolve(import.meta.dirname, '../saves')
const games = readdirSync(FOLDER).filter((file) => !file.startsWith('catalog')).map((file) => ({ file, saved: JSON.parse(readFileSync(path.join(FOLDER, file), 'utf8')) as SavedGame }))

test('salvataggi, 3 e CO-07: una partita di prima, di qualunque formato, si apre con il lotto e l’edificio identici casella per casella', () => {
  assert.ok(games.filter(({ saved }) => saved.format === 6).length >= 19)
  for (const { file, saved } of games.filter(({ saved: { format } }) => format < 7)) {
    const before = (rows(saved) as Pick<State, 'plan'>).plan, state = unpack(saved), { structure } = snapshot(state)
    assert.deepEqual(state.plan, { ...before, bought: [] }, file)
    assert.deepEqual([structure.lots, structure.bought], [[0], undefined], file)
    // la vista ne riceve le stesse caselle: la sala (2–13, 2–11), il retro (14–20, 2–6), lo scarico (14–20, 7–11)
    for (let col = 1; col <= 24; col++) for (let row = 1; row <= 18; row++) {
      const room = col >= 2 && col <= 13 && row >= 2 && row <= 11 ? 1 : col < 14 || col > 20 || row < 2 || row > 11 ? 0 : row <= 6 ? 2 : 3
      assert.equal(structure.rooms[0][cellNumber(lot(col, row))], room, `${file}: (${col}, ${row})`)
    }
    assert.equal(structure.rooms[0].reduce((sum, room) => sum + (room > 0 ? 1 : 0), 0), 120 + 35 + 35, file)
  }
})

test('salvataggi, 3 e CO-35: in una partita di prima si costruisce come in una nuova, e ciò che c’era rende 0 €', () => {
  for (const { file, saved } of games.filter(({ saved: { format } }) => format === 6)) {
    const state = unpack(saved)
    state.money.balance += 10_000
    state.money.start += 10_000
    const { balance } = state.money
    for (const row of state.money.rows) Object.assign(row, { after: row.after + 10_000 })
    // accanto al retro, in (21, 2): prima si compra, poi si toglie insieme a una casella dell'inizio
    must(state, { do: 'building.grow', portion: 1, at: lot(21, 2), room: 2, cost: 2_500, value: 0 })
    assert.deepEqual(fromRuns(state.plan.bought[0].cells), [cellNumber(lot(21, 2))], file)
    must(state, { do: 'building.shrink', portion: 1, at: lot(21, 2), value: 2_000 })
    assert.deepEqual([state.plan.bought, state.money.balance, check(state)], [[], balance - 500, []], file)
  }
})
