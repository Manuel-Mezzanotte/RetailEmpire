// Chi arriva e quando: il seme decide chi verrebbe, il negozio aperto chi viene davvero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, fingerprint, type State } from '../../src/rules'
import { isAtCheckout } from '../../src/rules/checkout/line'
import { listOf, wishesOf } from '../../src/rules/customers/wishes'
import { closeNow, openNow } from '../../src/rules/hours/opening'
import { accepts } from '../../src/rules/money/accept'
import type { PersonState } from '../../src/rules/state'
import { openReady } from '../../src/ready'
import { inLot, order, pass, sound } from './shop'
import { shopper } from './visits'

const HOUR = 60
const customersOf = ({ people }: State): readonly PersonState[] => people.filter(({ kind }) => kind === 'customer')
/** Il negozio di prova con 24 bottiglie di latte, portato a quest'ora del giorno 1. */
function fridgeAt(hour: number): State {
  const state = openReady('first-fridge')
  advance(state, hour * HOUR * 1_000)
  return state
}
/** I numeri di chi entra nei prossimi minuti, dal primo. */
function comers(state: State, minutes: number): readonly number[] {
  const seen = new Set(customersOf(state).map(({ id }) => id)), all: number[] = []
  for (let minute = 0; minute < minutes; minute++) {
    advance(state, state.now + 1_000)
    if (minute % 10 === 0) sound(state)
    for (const { id, visit } of customersOf(state)) if (!seen.has(id)) { seen.add(id); all.push(visit!.group) }
  }
  return all
}
/** Chi verrebbe fra due istanti, e prenderebbe almeno un prodotto della sua lista ai prezzi consigliati, o con il latte a quest'altro. */
const wanted = (state: State, from: number, to: number, milk = 160): readonly number[] => wishesOf(state.seed, 1)
  .filter(({ group, at }) => at >= from && at < to && listOf(state.seed, { group, day: 1 }, state.visits.photo!).some(({ product }) => accepts(state, { group, day: 1 }, product, { 'fresh-milk': milk, yogurt: 110, butter: 310, cream: 190, mozzarella: 350, ricotta: 240, eggs: 330, pudding: 140, 'fresh-pasta': 390, 'lactose-free-milk': 210 }[product]!)))
  .map(({ group }) => group)

test('CL-12, CL-13: a negozio aperto entra chi vorrebbe venire a quell’ora, e a negozio chiuso nessuno esce di casa', () => {
  const state = fridgeAt(9)
  assert.deepEqual(comers(state, 60), [])
  openNow(state)
  // passata la prima mezz'ora, quella di chi aveva trovato chiuso
  pass(state, 30)
  const from = state.now, came = comers(state, 90)
  assert.ok(came.length > 5, String(came.length))
  assert.deepEqual(came, wanted(state, from, state.now))
})

test('CL-12: resta a casa chi non prenderebbe niente né ai prezzi di oggi né a quelli consigliati: meno caro ne porta di più, più caro gli stessi', () => {
  const day = (milk: number): { readonly came: readonly number[]; readonly cheap: readonly number[]; readonly usual: readonly number[]; readonly state: State } => {
    const state = fridgeAt(9)
    assert.ok(order(state, { do: 'price.set', product: 'fresh-milk', price: milk }).ok)
    openNow(state)
    pass(state, 30)
    const from = state.now, came = comers(state, 240)
    return { state, came, cheap: wanted(state, from, state.now, milk), usual: wanted(state, from, state.now) }
  }
  const gift = day(10)
  assert.deepEqual(gift.came, gift.cheap)
  assert.ok(gift.came.length > gift.usual.length, `${gift.came.length} a 10 centesimi, ${gift.usual.length} al prezzo consigliato`)
  // più caro del consigliato vengono gli stessi di sempre: è in negozio che si accorgono del prezzo, e la causa si legge (CL-51)
  const dear = day(1_600)
  assert.deepEqual(dear.came, dear.usual)
  assert.ok(dear.cheap.length < dear.usual.length)
  assert.ok(dear.state.money.days[0].causes.some(({ cause, product }) => cause === 'price' && product === 'fresh-milk'))
})

test('CL-17: chi voleva venire nella mezz’ora prima dell’apertura arriva nella mezz’ora dopo, una volta sola', () => {
  const state = fridgeAt(10), opening = state.now
  openNow(state)
  const early = wanted(state, opening - 30_000, opening), first = comers(state, 30)
  assert.ok(early.length > 0)
  assert.deepEqual(first.filter((group) => early.includes(group)).toSorted((a, b) => a - b), early.toSorted((a, b) => a - b))
  // gli altri sono quelli di sempre, e chi voleva venire ancora prima non viene più
  assert.deepEqual(first.filter((group) => !early.includes(group)), wanted(state, opening, opening + 30_000))
})

test('CL-17: chi trova chiuso di nuovo resta a casa, e chi è già entrato non torna', () => {
  const state = fridgeAt(10)
  openNow(state)
  // chi viene in ritardo ha già il suo minuto: lo si legge da ciò che si salva
  const late = state.visits.late.map(({ group, at }) => ({ group, minute: (at - state.now) / 1_000 }))
  assert.ok(late.length > 2)
  const middle = late.map(({ minute }) => minute).toSorted((a, b) => a - b)[1] - 0.001
  pass(state, middle)
  closeNow(state)
  sound(state)
  pass(state, 20)
  openNow(state)
  const after = comers(state, 60)
  // chi doveva arrivare in quei venti minuti non viene più; chi aveva un minuto dopo sì, a quel minuto
  for (const { group, minute } of late) assert.equal(after.includes(group), minute > middle + 20 && wanted(state, 0, state.now).includes(group), `${group}, al minuto ${minute}`)
  assert.equal(new Set(after).size, after.length)
})

test('CL-14: stesso seme e stesse mosse, stessa giornata: in un colpo solo, o un decimo di secondo alla volta', () => {
  const [once, slowly] = [fridgeAt(9), fridgeAt(9)]
  for (const state of [once, slowly]) openNow(state)
  advance(once, 13 * HOUR * 1_000)
  while (slowly.now < once.now) advance(slowly, slowly.now + 100)
  assert.equal(fingerprint(slowly), fingerprint(once))
  assert.ok(customersOf(once).length > 5)
})

test('PA-68, PA-69, PA-70, CL-134: quando si chiude chi ha qualcosa va alla cassa, chi non ha niente esce subito, e in strada non parte più nessuno', () => {
  const state = fridgeAt(9)
  openNow(state)
  const empty = shopper(state, ['fresh-milk'], [4, 5]), full = shopper(state, ['fresh-milk'], [5, 3]), outside = shopper(state, ['fresh-milk'], [14, 16])
  Object.assign(full.visit!.list[0], { went: 'taken' })
  full.visit!.taken.push({ product: 'fresh-milk', units: 1, price: 160 })
  closeNow(state)
  sound(state)
  assert.deepEqual([empty.visit!.leaving, full.visit!.leaving, outside.visit!.leaving, isAtCheckout(state, full)], [true, false, true, true])
  // chi era ancora in strada non è fra chi è uscito senza niente per la chiusura
  assert.deepEqual([state.money.days[0].closing, state.money.days[0].causes, state.shop.state], [1, [], 'closing'])
  const many = state.people.length
  pass(state, 60)
  assert.ok(state.people.length < many)
  assert.ok(customersOf(state).every((one) => one === full), JSON.stringify(customersOf(state).map(({ cell }) => inLot(cell))))
})

test('PA-68: chi si presenta nell’istante in cui si chiude torna subito a casa, e non resta lì', () => {
  const state = fridgeAt(9)
  openNow(state)
  // è appena comparso sulla strada, e non ha ancora fatto un passo: può succedere quando si chiude da soli, a un'ora precisa
  shopper(state, ['fresh-milk'], [14, 18])
  closeNow(state)
  sound(state)
  assert.deepEqual([state.shop.state, state.money.days[0].closing], ['closed', 0])
  pass(state, 0.1)
  assert.deepEqual(customersOf(state), [])
})

test('CL-13: chi a mezzanotte è ancora nel lotto il giorno dopo non si sorteggia', () => {
  const state = fridgeAt(23)
  openNow(state)
  pass(state, 59)
  const late = shopper(state, ['fresh-milk'], [4, 5])
  pass(state, 2)
  assert.ok(state.visits.inside.includes(late.visit!.group))
  assert.deepEqual(state.visits.inside, customersOf(state).filter(({ visit }) => visit!.day === 1).map(({ visit }) => visit!.group))
})

test('AS-81: i clienti si presentano a turno fra venti, non a sorte', () => {
  const state = fridgeAt(9)
  openNow(state)
  pass(state, 180)
  const some = customersOf(state)
  assert.ok(some.length > 5)
  for (const { look, visit } of some) assert.equal(look, visit!.group % 20)
})

test('CL-38: senza una famiglia aperta nessuno chiede niente, e non entra nessuno', () => {
  const state = openReady('first-fridge')
  state.growth.families.splice(0)
  openNow(state)
  assert.deepEqual(state.visits.photo, { asked: [], shown: [] })
  assert.deepEqual(comers(state, 240), [])
  assert.ok(order(state, { do: 'shop.close' }).ok)
})
