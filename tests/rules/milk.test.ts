// Il giro intero, con i clienti veri: li manda il seme, scelgono, prendono, fanno la fila, pagano ed escono (CL-E1). È la prova che tiene
// insieme gli arrivi, la spesa, la cassa e i conti.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openReady } from '../../src/ready'
import { advance, apply, check, fingerprint, pack, unpack, type State } from '../../src/rules'
import { basketOf } from '../../src/rules/customers/visit'
import { addById, getById, type PersonState } from '../../src/rules/state'
import { S } from './placing'
import { at, inLot } from './shop'

const MILK = 'fresh-milk', TILL = 54, FRIDGE = 58
const milk = (state: State): number => getById(state.furniture, FRIDGE, 'il frigo').shelves.reduce((sum, { units }) => sum + units, 0)
const bags = (state: State): number => getById(state.furniture, TILL, 'la cassa').shelves[0].units
const sales = (state: State) => state.money.rows.filter(({ kind }) => kind === 'sale')

/** Il negozio di prova appena aperto, con il proprietario che va a servire. */
function opened(): State {
  const state = openReady('first-fridge')
  assert.equal(apply(state, { do: 'shop.open' }).ok, true)
  assert.equal(apply(state, { do: 'owner.work', work: { kind: 'serve', station: TILL } }).ok, true)
  return state
}

/** Avanti un decimo di minuto alla volta, finché succede. */
function until(state: State, what: string, happens: () => boolean): void {
  for (let steps = 0; !happens(); steps++) { assert.ok(steps < 3_000, `non succede mai: ${what}`); advance(state, state.now + 100) }
  assert.deepEqual(check(state), [], what)
}

test('CL-E1: il latte, dall’inizio alla fine: entra un cliente, prende una bottiglia, fa la fila, paga ed esce con la busta', () => {
  const state = opened(), { balance } = state.money, { xp } = state.growth, comesFrom = (person: PersonState): readonly number[] => inLot(person.from ?? person.cell)
  assert.deepEqual([milk(state), bags(state)], [24, 100])
  until(state, 'arriva qualcuno che vuole il latte', () => state.people.some(({ visit }) => visit?.list.some(({ product }) => product === MILK)))
  const buyer = state.people.find(({ visit }) => visit?.list.some(({ product }) => product === MILK))!
  // è qualcuno che ne vuole una: quante, è a sorte (CL-47)
  Object.assign(buyer.visit!, { list: [{ product: MILK, units: 1, matters: 'essential', went: null }] })
  // e ha già comprato altre volte, come nell'esempio: se no ai 2 XP si aggiungono i 3 del primo acquisto (SV-03)
  addById(state.groups, { id: buyer.visit!.group, wardrobe: 1, visits: 1, first: 1, last: 1, days: 1, spent: 160, departments: [{ department: 'dept-chilled', units: 1 }], recent: [MILK] })
  assert.deepEqual([comesFrom(buyer), basketOf(buyer), buyer.look >= 0], [[14, 18], [], true], 'arriva dalla strada, a mani vuote')
  until(state, 'la prende', () => basketOf(buyer).length > 0)
  assert.deepEqual([milk(state), basketOf(buyer), state.money.balance], [23, [{ product: MILK, units: 1, price: 160 }], balance], 'è nel suo inventario, e non l’ha ancora pagata')
  until(state, 'è davanti alla cassa', () => state.lines.some(({ people }) => people.some(({ who }) => who === buyer.id)))
  until(state, 'paga', () => sales(state).length > 0)
  const [{ about, amount, lines }] = sales(state)
  assert.deepEqual([about, amount, lines], [TILL, 160, [{ product: MILK, units: 1, price: 160 }, { product: 'paper-bags', units: 1, price: 0 }]])
  // intanto qualcun altro può aver già preso il suo: ogni bottiglia è nel frigo, o con chi l'ha presa, o pagata
  const others = state.people.flatMap(({ goods }) => goods).reduce((sum, { units }) => sum + units, 0)
  assert.deepEqual([state.money.balance - balance, state.growth.xp - xp, bags(state), milk(state) + others], [160, 2, 99, 23])
  assert.deepEqual([buyer.visit!.leaving, state.lines.flatMap(({ people }) => people).some(({ who }) => who === buyer.id)], [true, false], 'se ne va')
  until(state, 'esce dal lotto', () => !state.people.includes(buyer))
  assert.equal(state.money.balance - balance, sales(state).reduce((sum, sale) => sum + sale.amount, 0))
})

test('CL-14: lo stesso negozio, aperto due volte, fa la stessa giornata; e i soldi, il latte e le buste tornano fino all’ultimo (CL-143, PA-94)', () => {
  const state = opened(), again = opened(), { balance } = state.money
  let reopened = structuredClone(state)
  for (let hour = 8; hour <= 23; hour++) {
    const at = hour * 60_000
    advance(state, at)
    // una la si porta avanti a pezzi piccoli, l'altra la si salva e si riapre ogni ora
    while (again.now < at) advance(again, Math.min(at, again.now + 1_700))
    reopened = unpack(JSON.parse(JSON.stringify(pack(reopened))) as ReturnType<typeof pack>)
    advance(reopened, at)
    assert.deepEqual(check(state), [], `alle ${hour}`)
    assert.deepEqual([fingerprint(again), fingerprint(reopened)], [fingerprint(state), fingerprint(state)], `alle ${hour}`)
  }
  const sold = sales(state).reduce((sum, { lines }) => sum + (lines ?? []).reduce((all, { product, units }) => (product === MILK ? all + units : all), 0), 0)
  // le 24 bottiglie si vendono tutte, da una a quattro per volta; alle 20:00 si chiude con della gente dentro: alle 21:00 non c'è più nessuno
  assert.deepEqual([milk(state), sold, sales(state).length, bags(state)], [0, 24, 16, 84])
  assert.equal(state.money.balance - balance, 24 * 160)
  assert.deepEqual([state.shop.state, state.people.length, state.lines], ['closed', 1, []])
})

test('CL-140, PA-69: chi sta pagando finisce, anche se intanto si posa un arredo o si chiude il negozio', () => {
  for (const change of [{ do: 'furniture.buy', model: 'wall-shelf-small', place: { ...at(5, 2), facing: S }, cost: 15_000 }, { do: 'shop.close' }] as const) {
    const state = opened()
    until(state, 'paga', () => state.people.some(({ gesture }) => gesture?.kind === 'pay'))
    const buyer = state.people.find(({ gesture }) => gesture?.kind === 'pay')!, { gesture, since, wake } = buyer
    const reply = apply(state, change)
    assert.ok(reply.ok, JSON.stringify(reply))
    assert.deepEqual([buyer.gesture, buyer.since, buyer.wake, check(state)], [gesture, since, wake, []], change.do)
    advance(state, wake!)
    assert.deepEqual([sales(state).length, buyer.visit!.leaving], [1, true], change.do)
  }
})
