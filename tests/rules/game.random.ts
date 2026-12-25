// Partite a caso (docs/TECNICA.md, 9): succede di tutto, e dopo ogni passo si rifanno tutti i controlli di docs/tecnica/regole.md, 12.
// Quando arrivano le altre regole, `BusyShop` cede il posto alle mosse vere.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, check, fingerprint, pack, takeFrame, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { readSegments } from '../../src/shared/frame'
import { BusyShop } from './busy'
import { clock, newShop } from './shop'

const STEPS = 1_000
/** Se qualcosa non torna, dice con quale seme e a quale passo: con quelli succede di nuovo. */
const sound = (state: State, seed: number, step: number): void => assert.deepEqual(check(state), [], `seme ${seed}, passo ${step}, ${clock(state.now)}`)
const reopen = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))))

/** Si comincia alle 23:10, con i soldi per comprare: a metà della prova passa la mezzanotte. */
function busyShop(seed: number): BusyShop {
  const state = newShop({ seed })
  applyDev(state, { do: 'dev.money', more: 5_000_000 })
  advance(state, (23 * 60 + 10) * 1_000)
  return new BusyShop(state, seed)
}

for (let seed = 1; seed <= 6; seed++) {
  test(`una partita a caso, seme ${seed}: i conti tornano a ogni passo, viene sempre uguale, e riaperta continua uguale`, () => {
    const busy = busyShop(seed), twin = busyShop(seed)
    let copy = busyShop(seed), aside = 0, parcels = 0
    for (let step = 1; step <= STEPS; step++) {
      for (const one of [busy, twin, copy]) one.step()
      sound(busy.state, seed, step)
      const message = takeFrame(busy.state)
      aside += readSegments(message).filter(({ atOnce }) => atOnce).length
      parcels += message.changes.filter((change) => change.is === 'furniture' && change.now?.state === 'parcel').length
      // la terza partita si salva e si riapre di continuo, anche a metà di un passo e con un ordine appena dato
      if (step % 7 === 0) copy = new BusyShop(reopen(copy.state), copy.seed)
      if (step % 50 === 0) assert.deepEqual([fingerprint(twin.state), fingerprint(copy.state)], [fingerprint(busy.state), fingerprint(busy.state)], `seme ${seed}, passo ${step}`)
    }
    const { nextId, furniture, history, money } = busy.state
    const happened = { days: money.days.length, furniture: furniture.length, people: nextId - 1 - furniture.length, products: history.goods.length, payments: money.rows.length, aside, parcels }
    assert.ok(happened.days === 2 && happened.furniture > 65 && happened.people > 15 && happened.products > 5 && happened.payments > 30 && aside > 2 && parcels > 1, `è successo poco: ${JSON.stringify(happened)}`)
  })
}
