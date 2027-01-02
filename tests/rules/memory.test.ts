// Ciò che resta di una visita finita (CL-132), e gli orari che servono a raccontarla.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PAPER_BAGS } from '../../src/catalog'
import { openReady } from '../../src/ready'
import { advance, check, pack, unpack, type State } from '../../src/rules'
import { daysOf, remember } from '../../src/rules/customers/memory'
import { homeOf } from '../../src/rules/customers/neighbourhood'
import { leave } from '../../src/rules/people/people'
import type { PartyState, PersonState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber } from '../../src/shared/basics'
import { at, must, pass, sound } from './shop'
import { toShelf } from './stock'
import { come, sala, shopper } from './visits'

const DAY = 1_440_000
const party = (state: State, more: Partial<PartyState> = {}): PartyState => ({ people: 2, travel: 'foot', budget: 3_000, carrier: 'hand', errand: null, came: state.now, entered: null, paid: null, joined: null, out: null, ...more })
/** Un gruppo del quartiere che comincia adesso la spesa da quella casella, e prende volentieri quei prodotti. */
function neighbour(state: State, group: number, products: readonly string[], from: readonly [number, number]): PersonState {
  const person = shopper(state, products, from)
  Object.assign(person.visit!, { group, day: Math.floor(state.now / DAY) + 1, party: party(state) })
  return person
}
/** Una sala con il riso e la pasta, e il proprietario alla cassa. */
function served(): State {
  const { state, ids: [rice] } = sala([4, 'rice', 30], [7, 'penne', 30]), till = state.furniture.find(({ model }) => model === 'checkout-compact')!
  assert.ok(rice)
  toShelf(state, till.id, 1, PAPER_BAGS, 100)
  must(state, { do: 'owner.work', work: { kind: 'serve', station: till.id } })
  return state
}

test('CL-132, CL-143: di chi ha comprato resta la visita intera, con gli orari, e il ricordo del gruppo: quando, quanto, dove e che cosa', () => {
  const state = served(), came = state.now, one = neighbour(state, 5_801, ['rice', 'penne'], [4, 6])
  while (one.visit!.party!.entered === null) pass(state, 0.1)
  while (state.people.includes(one)) pass(state, 0.1)
  const [visit] = state.history.visits, { entered, paid, left } = visit
  assert.equal(state.history.visits.length, 1)
  assert.ok(came <= entered && entered < paid! && paid! < left && left <= state.now, JSON.stringify(visit))
  assert.deepEqual([visit.id, visit.group, visit.day, visit.people, visit.travel, visit.budget, visit.carrier, visit.look], [one.id, 5_801, 1, 2, 'foot', 3_000, 'hand', one.look])
  assert.deepEqual([visit.list.map(({ product, went }) => `${product} ${went}`), visit.taken.map(({ product, units }) => `${units} ${product}`).sort()], [['rice taken', 'penne taken'], ['1 penne', '1 rice']])
  assert.deepEqual(state.groups, [{ id: 5_801, wardrobe: 1, visits: 1, first: 1, last: 1, days: 1, spent: 300 + 110, departments: [{ department: 'dept-pantry', units: 2 }], recent: visit.taken.map(({ product }) => product).reverse() }])
  // si salva e si riapre
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(state)))).history.visits, state.history.visits)
})

test('CL-132, CL-134: chi esce a mani vuote ha un ricordo senza spesa; chi non è mai entrato, e un passante della fase 1, non ne lasciano', () => {
  const { state } = sala([4, 'rice', 0]), empty = neighbour(state, 40, ['rice'], [4, 6]), outside = come(state, { group: 41, leaving: true, party: party(state) }), passing = shopper(state, ['rice'], [5, 6])
  outside.cell = cellNumber(at(14, 16))
  setWake(state, 'person', outside, state.now)
  pass(state, 40)
  assert.deepEqual([empty, outside, passing].map((one) => state.people.includes(one)), [false, false, false])
  assert.deepEqual(state.history.visits.map(({ group, paid, taken, moment }) => [group, paid, taken, moment !== null]), [[40, null, [], true]])
  assert.deepEqual(state.groups, [{ id: 40, wardrobe: 1, visits: 1, first: 1, last: 1, days: 1, spent: 0, departments: [], recent: [] }])
})

test('SV-03: il primo acquisto di un gruppo dà 3 XP oltre ai 2 dello scontrino; i suoi dopo no, nemmeno un altro giorno; quello di un altro gruppo sì, anche di un visitatore', () => {
  const state = served(), xp: number[] = []
  /** Viene, compra il riso ed esce. Uno a cui il prezzo non va bene ha la stessa lista, e non compra. */
  const visit = (group: number, buys = true): void => {
    const before = state.growth.xp, person = neighbour(state, group, ['rice'], [4, 6])
    if (!buys) Object.assign(person.visit!, { party: party(state, { budget: 1 }) })
    while (state.people.includes(person)) advance(state, state.now + 500)
    xp.push(state.growth.xp - before)
  }
  visit(5_801, false)
  visit(5_801)
  visit(5_801)
  assert.equal(homeOf(7_605).profile, 'visitor')
  visit(7_605)
  advance(state, state.now + DAY)
  visit(5_801)
  // a mani vuote niente; chi era già entrato senza comprare ha ancora il suo primo acquisto da fare
  assert.deepEqual(xp, [0, 5, 2, 5, 2])
  assert.deepEqual(state.groups.map(({ id, visits }) => [id, visits]), [[5_801, 4], [7_605, 1]])
  sound(state)
})

test('CL-132: le visite si tengono sette giorni, il ricordo per sempre: le date degli ultimi ventotto, e gli ultimi sei prodotti diversi', () => {
  const { state } = sala([4, 'rice', 20]), all = ['rice', 'penne', 'salt', 'sugar', 'flour', 'vinegar', 'polenta'], on = [1, 2, 9, 31, 40]
  for (const [i, day] of on.entries()) {
    if (state.now < (day - 1) * DAY) advance(state, (day - 1) * DAY + 1_000)
    // esce adesso, con due prodotti pagati: l'ultimo che ha preso è il primo del ricordo
    const taken = [all[i], all[i + 2]].map((product) => ({ product, units: 2, price: 100 }))
    const person = come(state, { group: 77, day, leaving: true, taken, party: party(state, { entered: state.now, paid: state.now }) })
    remember(state, person)
    leave(state, person)
  }
  const [known] = state.groups
  assert.deepEqual([known.visits, known.first, known.last, known.spent], [5, 1, 40, 5 * 400])
  // dal giorno 40 tornando indietro di ventotto giorni si arriva al 13
  assert.deepEqual(daysOf(known), [40, 31])
  assert.deepEqual(known.recent, ['polenta', 'flour', 'vinegar', 'sugar', 'salt', 'penne'])
  assert.deepEqual(known.departments, [{ department: 'dept-pantry', units: 20 }])
  assert.deepEqual(state.history.visits.map(({ day }) => day), [40])
  // il giorno 40 si vede fino alla fine del 47, e a mezzanotte sparisce
  advance(state, 47 * DAY - 1_000)
  assert.equal(state.history.visits.length, 1)
  advance(state, 47 * DAY)
  assert.deepEqual([state.history.visits.length, state.groups.length], [0, 1])
})

test('CL-05 e CL-61: ogni profilo cammina al suo passo: dieci caselle durano 4 minuti al proprietario, 5,7 a un cliente anziano e 3,3 a un lavoratore', () => {
  for (const [who, group, minutes] of [['lavoratore', 800, 3.33], ['studente', 3, 3.64], ['alto potere di spesa', 6_400, 4], ['famiglia', 2_400, 4.44], ['cliente anziano', 5_800, 5.71], ['passante della fase 1', null, 4]] as const) {
    const { state } = sala([12, 'rice', 30]), person = shopper(state, ['rice'], [2, 3]), start = state.now
    if (group !== null) Object.assign(person.visit!, { group, party: party(state, { entered: state.now }) })
    while (person.gesture === null) { advance(state, state.now + 10); assert.ok(state.now < start + 20_000, who) }
    const steps = 10, took = (person.since - start) / 1_000
    assert.ok(Math.abs(took - minutes) < 0.02, `${who}: ${steps} caselle in ${took} minuti, e non ${minutes}`)
    sound(state)
  }
})

test('CL-132: nel gioco vero ogni visita finita è di un gruppo che si ricorda, e i conti tornano', () => {
  const state = openReady('first-line')
  must(state, { do: 'owner.work', work: { kind: 'serve', station: state.lines[0].checkout } })
  for (let hour = 0; hour < 15; hour++) { advance(state, state.now + 60_000); assert.deepEqual(check(state), []) }
  const { visits } = state.history
  assert.ok(visits.length > 20, `${visits.length} visite`)
  assert.equal(state.groups.reduce((sum, group) => sum + group.visits, 0), visits.length)
  assert.equal(state.groups.reduce((sum, { spent }) => sum + spent, 0), state.money.days[0].profit.income)
  assert.equal(visits.filter(({ paid }) => paid !== null).length, state.money.days[0].receipts)
})
