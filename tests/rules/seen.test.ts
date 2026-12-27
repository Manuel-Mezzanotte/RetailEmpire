// Le schede mentre qualcuno sistema un ripiano: i pezzi si contano come si vedono, uno dopo l'altro (ME-04). Per le regole passano alla fine.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, fingerprint, readPage, type State } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import type { Id } from '../../src/shared/basics'
import type { CheckoutPage } from '../../src/shared/pages/checkout'
import type { FurniturePage } from '../../src/shared/pages/furniture'
import type { OwnerPage } from '../../src/shared/pages/owner'
import type { ProductPage } from '../../src/shared/pages/product'
import { customerAt, inHand, label, restock, standAt, takeBack } from './errands'
import { S, shopWith } from './placing'
import { must, sound } from './shop'
import { onShelves, toDock, toShelf } from './stock'

const read = <Page>(state: State, page: string, of: Id | string): Page => readPage(state, { page, of }) as Page
/** Il primo ripiano nella sua scheda; il prodotto nella sua: esposti, in mano; che cosa tiene il proprietario nella sua. */
function told(state: State, furniture: Id) {
  const before = fingerprint(state), page = read<FurniturePage>(state, 'furniture', furniture), [{ units, missing }] = page.shelves
  const { displayed, carried, shelves } = read<ProductPage>(state, 'product', 'penne'), { holds } = readPage(state, { page: 'owner' }) as OwnerPage
  assert.equal(shelves[0].units, units, 'la scheda del prodotto e quella dello scaffale dicono lo stesso ripiano')
  assert.equal(fingerprint(state), before, 'leggere una scheda non cambia niente')
  return [units, missing ? 'finito' : page.says.code, displayed, carried, holds.map((held) => held.units)]
}
/** Fino all'inizio del gesto con cui posa sul ripiano, o prende da lì. */
function untilHe(state: State, kind: 'take' | 'put'): number {
  for (let step = 0; step < 600; step++) {
    const { gesture, since } = ownerOf(state)
    if (gesture?.kind === kind) return since
    advance(state, state.now + 100)
  }
  throw new Error(`non ha mai fatto «${kind}»`)
}
function pantry(units: number, onShelf = 0): { readonly state: State; readonly shelf: Id } {
  const state = shopWith(['wall-shelf-small', 2, 2, S], ['storage-rack-small', 14, 2, S]), shelf = state.furniture.at(-2)!.id
  label(state, shelf, 'penne')
  if (units > 0) toDock(state, 0, 'penne', units)
  if (onShelf > 0) toShelf(state, shelf, 1, 'penne', onShelf)
  standAt(state, 16, 9)
  return { state, shelf }
}

test('ME-04: mentre il proprietario sistema 24 penne la scheda dello scaffale le conta una dopo l’altra, e quelle in mano calano; per le regole passano tutte alla fine', () => {
  const { state, shelf } = pantry(24)
  assert.deepEqual(told(state, shelf), [0, 'finito', 0, 0, []])
  must(state, restock(shelf, 1))
  const start = untilHe(state, 'put'), at = (time: number) => { advance(state, start + time); return told(state, shelf) }
  // il gesto dura cinque minuti e mezzo (ME-63): una ogni 229 millesimi di minuto e qualcosa
  assert.deepEqual(at(100), [0, 'finito', 0, 24, [24]])
  assert.deepEqual(at(229), [0, 'finito', 0, 24, [24]])
  assert.deepEqual(at(230), [1, 'nothing.missing', 1, 23, [23]])
  assert.deepEqual(at(2_750), [12, 'nothing.missing', 12, 12, [12]])
  assert.deepEqual([onShelves(state, shelf)[0], inHand(state)], [null, ['24 penne d0']])
  assert.deepEqual(at(5_499), [23, 'nothing.missing', 23, 1, [1]])
  assert.deepEqual(at(5_500), [24, 'nothing.missing', 24, 0, []])
  assert.deepEqual(onShelves(state, shelf)[0], ['penne', 24])
  sound(state)
})

test('ME-04: fermato a metà, la scheda torna ai pezzi di prima: quelli che aveva posato sono di nuovo in mano sua', () => {
  const { state, shelf } = pantry(10, 5)
  must(state, restock(shelf, 1))
  const start = untilHe(state, 'put')
  advance(state, start + 1_300)                                      // dieci penne in due minuti e mezzo
  assert.deepEqual(told(state, shelf), [10, 'nothing.missing', 10, 5, [5]])
  must(state, { do: 'owner.stop' })
  assert.deepEqual(told(state, shelf), [5, 'nothing.missing', 5, 10, [10]])
  sound(state)
})

test('ME-04, ME-51: chi riporta la merce in magazzino la toglie un pezzo dopo l’altro, meno quelli che un cliente sta prendendo', () => {
  const { state, shelf } = pantry(0, 20)
  must(state, takeBack(shelf, 1))
  const start = untilHe(state, 'take'), { wake } = ownerOf(state)
  assert.ok(wake !== null)
  advance(state, start + (wake - start) / 2)
  assert.deepEqual(told(state, shelf), [10, 'nothing.missing', 10, 10, [10]])
  // quattro sono già di un cliente: ne restano sedici, e a metà del gesto ne ha tolte otto
  Object.assign(customerAt(state), { gesture: { kind: 'pick', product: 'penne', units: 4, place: { at: 'onShelf', furniture: shelf, shelf: 1 } } })
  assert.deepEqual(told(state, shelf), [12, 'nothing.missing', 12, 8, [8]])
})

test('ME-04, ME-112: anche le buste di una cassa: dalla prima posata la scheda non dice più che sono finite', () => {
  const state = shopWith(['checkout-compact', 6, 8, S]), till = state.furniture.at(-1)!.id
  toDock(state, 0, 'paper-bags', 100)
  standAt(state, 16, 9)
  const page = () => { const { shelves: [{ units }], says } = read<CheckoutPage>(state, 'furniture', till); return [units, says.code] }
  assert.deepEqual(page(), [0, 'bags.missing'])
  must(state, restock(till, 1))
  const start = untilHe(state, 'put'), { wake } = ownerOf(state)
  assert.ok(wake !== null)
  assert.deepEqual(page(), [0, 'bags.missing'])
  advance(state, start + (wake - start) / 4)
  assert.deepEqual(page(), [25, 'nothing.missing'])
  advance(state, wake)
  assert.deepEqual([page(), onShelves(state, till)[0]], [[100, 'nothing.missing'], ['paper-bags', 100]])
})
