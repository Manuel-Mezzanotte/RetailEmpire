// Quanto tempo chiedono le regole (docs/TECNICA.md, 10). Ogni prova prende il migliore di tre giri, perché con altri programmi aperti
// un tempo può raddoppiare da solo. Il negozio è quello di partenza, l'unico che c'è: quello grande arriva con le sue regole.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { advance, pack, snapshot, takeFrame, type State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import { BusyShop } from './busy'
import { at, newShop } from './shop'

const CROWD = 400
/** Un negozio con 400 persone che camminano, già in movimento. */
function crowded(seed: number): BusyShop {
  const busy = new BusyShop(newShop({ seed }), seed, CROWD)
  busy.fill()
  for (let step = 0; step < 100; step++) busy.step()
  takeFrame(busy.state)
  return busy
}
/** Quanti millesimi di secondo ci mette. */
function lasts(work: () => void): number { const start = performance.now(); work(); return performance.now() - start }
/** Il migliore di tre giri, una misura alla volta. */
function best(round: (seed: number) => Readonly<Record<string, number>>): Record<string, number> {
  const rounds = [1, 2, 3].map(round)
  return Object.fromEntries(Object.keys(rounds[0]).map((name) => [name, Math.min(...rounds.map((one) => one[name]))]))
}
/** Di ogni misura: quanto fa oggi su questo Mac, e il limite. Si ferma a cinque volte il numero di oggi, o al limite se è più basso. */
function within(context: TestContext, measured: Readonly<Record<string, number>>, expected: Readonly<Record<string, readonly [today: number, limit: number]>>): void {
  for (const [name, [today, most]] of Object.entries(expected)) {
    const limit = Math.min(today * 5, most)
    context.diagnostic(`${name}: ${measured[name].toFixed(2)} (al massimo ${limit})`)
    assert.ok(measured[name] <= limit, `${name}: ${measured[name].toFixed(2)}, al massimo ${limit}`)
  }
}

test('TECNICA 10: un passo con 400 persone che camminano, e il suo messaggio alla vista', (context) => {
  within(context, best((seed) => {
    const busy = crowded(seed), times: number[] = []
    for (let step = 0; step < 600; step++) {
      times.push(lasts(() => { advance(busy.state, busy.state.now + 100); takeFrame(busy.state) }))
      busy.act()
    }
    return { 'un passo in media, ms': times.reduce((sum, time) => sum + time, 0) / times.length, 'il passo più lungo, ms': Math.max(...times) }
  }), { 'un passo in media, ms': [0.12, 2], 'il passo più lungo, ms': [6.5, 20] })
})

test('TECNICA 10: il primo passo dopo aver posato un arredo, con le strade da rifare', (context) => {
  within(context, best((seed) => {
    const { state } = crowded(seed), times: number[] = []
    for (let col = 1; col <= 11; col++) {
      addFurniture(state, { model: 'wall-shelf-small', place: { ...at(col, 1), facing: 2 }, paid: 0, state: 'ready' })
      times.push(lasts(() => advance(state, state.now + 100)))
      advance(state, state.now + 1_000)
    }
    return { 'il passo dopo una posa, ms': Math.max(...times) }
  }), { 'il passo dopo una posa, ms': [5, 40] })
})

test('TECNICA 10: preparare un salvataggio e uno stato completo', (context) => {
  within(context, best((seed) => {
    const { state } = crowded(seed)
    const save = (whole: State): string => JSON.stringify(pack(whole))
    return { 'preparare il salvataggio, ms': lasts(() => save(state)), 'lo stato completo, ms': lasts(() => snapshot(state)) }
  }), { 'preparare il salvataggio, ms': [0.7, 80], 'lo stato completo, ms': [0.15, 20] })
})
