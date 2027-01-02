import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEPARTMENTS, FURNITURE, PRODUCTS, STRUCTURE, SUPPLIES, isBuilt } from '../../src/catalog'
import { canBuy, isAsked, openFamily } from '../../src/rules/growth/open'
import { newShop } from './shop'

const bought = (entries: readonly { readonly id: string }[]) => { const state = newShop(); return entries.filter((entry) => canBuy(state, entry.id)).map(({ id }) => id) }

test('SV-21: con i giri 1 e 2 della fase 2 si comprano ventisei arredi, sei reparti, le buste di carta, i pezzi di muro che hanno il modello, caselle di edificio e terreni; il resto non è ancora costruito', () => {
  // gli otto della fase 1, dodici scaffali, e i sei arredi da cui si prendono cestini e carrelli. Posto auto (260) e marciapiede (272) ci sono già, e non si comprano ancora
  assert.deepEqual(bought(FURNITURE).map((id) => FURNITURE.find((entry) => entry.id === id)?.code).sort(), [
    '001', '002', '003', '004', '005', '006', '007', '008', '009', '010', '011', '012', '013', '014', '015', '016', '017', '108', '118', '124', '175', '176', '177', '178', '179', '182',
  ])
  const many = new Map<string, number>()
  for (const id of bought(PRODUCTS)) { const { department } = PRODUCTS.find((one) => one.id === id)!; many.set(department, (many.get(department) ?? 0) + 1) }
  assert.deepEqual(Object.fromEntries(many), { 'dept-pantry': 10, 'dept-chilled': 10, 'dept-canned-goods': 10, 'dept-breakfast': 10, 'dept-snacks': 10, 'dept-drinks': 14 })
  // un reparto senza niente in vendita non si mostra: lo dice la stessa domanda
  assert.deepEqual(DEPARTMENTS.filter(isBuilt).map(({ id }) => id).sort(), [...many.keys()].sort())
  assert.deepEqual(bought(SUPPLIES), ['paper-bags'])
  const state = newShop()
  for (const id of ['parking-space', 'sidewalk']) assert.equal(canBuy(state, id), false, id)
  for (const id of ['structure-wall', 'structure-door', 'structure-floor', 'structure-partition', 'structure-interior-door', 'lot-small', 'lot-extra-large']) assert.equal(canBuy(state, id), true, id)
  // niente dei giri dopo, nemmeno un pezzo di muro: frutta, verdura, surgelati, carne, pesce, i loro banchi e le casse a nastro
  for (const id of ['apples', 'tomatoes', 'frozen-pizza', 'steak', 'salmon', 'checkout-belt-short', 'open-cooler-large', 'produce-scale', 'structure-automatic-door']) assert.equal(canBuy(state, id), false, id)
  for (const entry of [...FURNITURE, ...PRODUCTS, ...SUPPLIES, ...STRUCTURE]) if (entry.phase > 2) assert.equal(canBuy(state, entry.id), false, entry.id)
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
