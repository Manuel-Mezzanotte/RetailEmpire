// Quanto chiedono le regole mentre il tempo passa (docs/TECNICA.md, 10). Il negozio è quello di partenza, l'unico che c'è: quello grande
// arriva con le sue regole.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { serialize } from 'node:v8'
import { advance, pack, snapshot, takeFrame, unpack, type SavedGame, type State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import { cellNumber } from '../../src/shared/basics'
import { SEGMENT_BYTES } from '../../src/shared/frame'
import { BusyShop } from './busy'
import { at, newShop } from './shop'
import { best, lasts, within } from './timing'

const CUSTOMERS = 400, STEPS = 600
/** Un passo, poi ciò che succede: chi è uscito è subito sostituito, così i clienti restano 400. */
function next(busy: BusyShop): void { busy.step(); busy.fill(CUSTOMERS) }
/**
 * Un negozio con 400 clienti già in giro. Entrano un po' alla volta: tutti insieme farebbero ogni passo nello stesso istante. Con soste
 * fino a 20 minuti ne cammina circa la metà, come nel prototipo che ha dato i limiti.
 */
function crowded(seed: number): BusyShop {
  const busy = new BusyShop(newShop({ seed }), seed, CUSTOMERS, 20_000)
  for (let customers = 10; customers <= CUSTOMERS; customers += 10) { busy.fill(customers); busy.step() }
  for (let step = 0; step < 100; step++) next(busy)
  takeFrame(busy.state)
  return busy
}
test('TECNICA 10: un passo con 400 clienti in giro, metà in cammino', (context) => {
  within(context, best((seed) => {
    const busy = crowded(seed), times: number[] = []
    let walking = 0
    for (let step = 0; step < STEPS; step++) {
      times.push(lasts(() => { advance(busy.state, busy.state.now + 100); takeFrame(busy.state) }))
      const { people } = busy.state
      assert.equal(people.length, CUSTOMERS + 1, 'i clienti, e il proprietario')
      walking += people.filter(({ from }) => from !== null).length
      busy.act()
      busy.fill(CUSTOMERS)
    }
    assert.ok(walking / STEPS > CUSTOMERS * 0.4, `in cammino ce ne sono solo ${Math.round(walking / STEPS)}`)
    return { 'un passo in media, ms': times.reduce((sum, time) => sum + time, 0) / STEPS, 'il passo più lungo, ms': Math.max(...times) }
  }), { 'un passo in media, ms': [0.12, 2], 'il passo più lungo, ms': [2.3, 20] })
})

test('TECNICA 10: il messaggio alla vista con 400 clienti in giro', (context) => {
  // il peso non è un tempo, viene sempre uguale: qui vale il peggiore dei tre giri
  let heaviest = 0
  for (const seed of [1, 2, 3]) {
    const busy = crowded(seed)
    for (let step = 0; step < STEPS; step++) {
      advance(busy.state, busy.state.now + 100)
      const { count, changes } = takeFrame(busy.state)
      // il resto si pesa com'è copiato da un processo all'altro
      heaviest = Math.max(heaviest, count * SEGMENT_BYTES + serialize(changes).length)
      busy.act()
      busy.fill(CUSTOMERS)
    }
  }
  within(context, { 'il messaggio più pesante, byte': heaviest }, { 'il messaggio più pesante, byte': [heaviest, 4_000] })
})

test('TECNICA 10: il primo passo dopo aver posato un arredo, con le strade da rifare', (context) => {
  within(context, best((seed) => {
    const busy = crowded(seed), times: number[] = []
    for (let col = 1; col <= 11; col++) {
      times.push(lasts(() => {
        addFurniture(busy.state, { model: 'wall-shelf-small', place: { ...at(col, 1), facing: 2 }, paid: 0, state: 'ready' })
        advance(busy.state, busy.state.now + 100)
      }))
      for (let step = 0; step < 10; step++) next(busy)
    }
    return { 'il passo dopo una posa, ms': Math.max(...times) }
  }), { 'il passo dopo una posa, ms': [2.1, 40] })
})

test('TECNICA 10: preparare un salvataggio e uno stato completo', (context) => {
  within(context, best((seed) => {
    const { state } = crowded(seed)
    const save = (whole: State): string => JSON.stringify(pack(whole))
    return { 'preparare il salvataggio, ms': lasts(() => save(state)), 'lo stato completo, ms': lasts(() => snapshot(state)) }
  }), { 'preparare il salvataggio, ms': [0.7, 80], 'lo stato completo, ms': [0.12, 20] })
})

/** Il retro allungato verso nord, con 108 scaffali pieni a due a due intorno a nove corridoi: nel lotto di partenza non ci starebbero. */
function longBack(seed: number): State {
  const state = newShop({ seed }), { rooms, pieces } = state.plan, [first, last] = [at(14, 2), at(20, 2)]
  state.plan.pieces = pieces.filter(({ edge: { col, row, side } }) => side !== 'north' || row !== first.row || col < first.col || col > last.col)
  rooms[1].cells.unshift(...Array.from({ length: 27 }, (_, row) => [cellNumber(at(14, row - 25)), 7]).flat())
  for (let aisle = 0; aisle > -27; aisle -= 3) for (const [row, facing] of [[aisle + 1, 0], [aisle - 1, 2]] as const) for (let col = 15; col <= 20; col++) {
    const { shelves } = addFurniture(state, { model: 'storage-rack-small', place: { ...at(col, row), facing }, paid: 26_000, state: 'ready' })
    shelves.forEach((shelf, index) => Object.assign(shelf, { label: 'penne', product: 'penne', units: 90 + index }))
  }
  return state
}
test('TECNICA 10: riaprire ciò che si salva, prima di mandarlo, con cento scaffali pieni e 400 clienti', (context) => {
  within(context, best((seed) => {
    const state = longBack(seed)
    new BusyShop(state, seed, CUSTOMERS).fill(CUSTOMERS)
    const text = JSON.stringify(pack(state)), open = (): State => unpack(JSON.parse(text) as SavedGame)
    open()
    return { 'riaprirlo, ms': lasts(open) }
  }), { 'riaprirlo, ms': [2.2, 20] })
})
