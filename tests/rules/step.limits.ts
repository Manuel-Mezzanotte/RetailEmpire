// Quanto chiedono le regole (docs/TECNICA.md, 10). Ogni prova prende il migliore di tre giri, perché con altri programmi aperti un
// tempo può raddoppiare da solo. Il negozio è quello di partenza, l'unico che c'è: quello grande arriva con le sue regole.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { serialize } from 'node:v8'
import { advance, pack, snapshot, takeFrame, type State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import { SEGMENT_BYTES } from '../../src/shared/frame'
import { BusyShop } from './busy'
import { at, newShop } from './shop'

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
      // il resto si pesa com'è copiato da un processo all'altro. La strada del proprietario no: parte a un clic, non a ogni passo
      heaviest = Math.max(heaviest, count * SEGMENT_BYTES + serialize(changes.filter(({ is }) => is !== 'path')).length)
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
      addFurniture(busy.state, { model: 'wall-shelf-small', place: { ...at(col, 1), facing: 2 }, paid: 0, state: 'ready' })
      times.push(lasts(() => advance(busy.state, busy.state.now + 100)))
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
