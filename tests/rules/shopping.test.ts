// La spesa di un cliente: dal ripiano più vicino, un posto per uno, un pezzo per volta. Si guarda con una lista scritta a mano, a negozio
// chiuso: così non entra nessun altro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { State } from '../../src/rules'
import { isAtCheckout } from '../../src/rules/checkout/line'
import { openNow } from '../../src/rules/hours/opening'
import type { FurnitureState, PersonState } from '../../src/rules/state'
import { openReady } from '../../src/ready'
import { inLot, pass, sound } from './shop'

const fridgeOf = ({ furniture }: State): FurnitureState => furniture.find(({ model }) => model === 'fridge-double-door')!
const milkIn = (state: State): number => fridgeOf(state).shelves.reduce((sum, { units }) => sum + units, 0)
const customersOf = ({ people }: State): readonly PersonState[] => people.filter(({ kind }) => kind === 'customer')

test('chi entra va al frigorifero, prende una bottiglia di latte e va in fila (CL-E1, prima metà)', () => {
  const state = openReady('first-fridge'), balance = state.money.balance
  assert.equal(milkIn(state), 24)
  openNow(state)
  while (customersOf(state).length === 0) pass(state, 1)
  const [first] = customersOf(state)
  // viene dalla strada, lungo il vialetto
  assert.equal(inLot(first.cell)[0], 14)
  assert.deepEqual(first.visit?.list, [{ product: 'fresh-milk', units: 1, went: null }])
  while (milkIn(state) === 24) pass(state, 1)
  // la bottiglia è sua, ma finché non paga non è né uno scontrino né dei soldi (CL-62)
  assert.equal(milkIn(state), 23)
  assert.deepEqual([first.visit?.taken, first.goods], [[{ product: 'fresh-milk', units: 1, price: 160 }], [{ product: 'fresh-milk', units: 1, home: null }]])
  assert.ok(isAtCheckout(state, first))
  assert.deepEqual([state.money.balance, state.money.days[0].receipts], [balance, 0])
  sound(state)
})
