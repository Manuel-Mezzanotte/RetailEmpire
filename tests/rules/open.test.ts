import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE, PRODUCTS, STRUCTURE, SUPPLIES } from '../../src/catalog'
import { canBuy, isAsked, openFamily } from '../../src/rules/growth/open'
import { newShop } from './shop'

const bought = (entries: readonly { readonly id: string }[]) => { const state = newShop(); return entries.filter((entry) => canBuy(state, entry.id)).map(({ id }) => id) }

test('SV-21: nella fase 1 si comprano otto arredi, diciannove prodotti, le buste di carta e i pezzi di muro; il resto non è ancora costruito', () => {
  // i dieci arredi della fase, meno posto auto (260) e marciapiede (272), che ci sono già ma si comprano dalla fase 2
  assert.deepEqual(bought(FURNITURE).map((id) => FURNITURE.find((entry) => entry.id === id)?.code).sort(), ['001', '002', '005', '016', '017', '108', '118', '124'])
  assert.equal(bought(PRODUCTS).length, 19)
  assert.deepEqual(bought(SUPPLIES), ['paper-bags'])
  const state = newShop()
  for (const id of ['parking-space', 'sidewalk', 'structure-floor', 'structure-partition', 'structure-interior-door', 'olive-oil']) assert.equal(canBuy(state, id), false, id)
  for (const id of ['structure-wall', 'structure-door']) assert.equal(canBuy(state, id), true, id)
  // niente delle fasi dopo, nemmeno i terreni
  for (const entry of [...FURNITURE, ...PRODUCTS, ...SUPPLIES, ...STRUCTURE]) if (entry.phase > 1) assert.equal(canBuy(state, entry.id), false, entry.id)
})

test('SV-21: di una voce che non esiste si dice di no, senza rompersi', () => {
  const state = newShop()
  for (const id of ['', 'nessuno', 'constructor', 'toString', '017']) assert.equal(canBuy(state, id), false, id)
})

test('prima dell’albero una famiglia si chiede da quando ha avuto un ripiano in sala, e poi per sempre (CL-38)', () => {
  const state = newShop()
  assert.equal(isAsked(state, 'node-dairy'), false)
  openFamily(state, 'node-dairy')
  assert.equal(isAsked(state, 'node-dairy'), true)
  assert.equal(isAsked(state, 'start'), false)
  state.now += 3 * 1_440_000
  openFamily(state, 'node-dairy')
  openFamily(state, 'start')
  assert.deepEqual(state.growth.families, [{ node: 'node-dairy', since: 1 }, { node: 'start', since: 4 }], 'conta la prima volta')
})
