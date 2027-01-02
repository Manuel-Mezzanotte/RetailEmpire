// Terreni, stanze e «Sostituisci» nel negozio finto (docs/tecnica/formati.md, 6). I nomi delle prove non hanno codici di regole: quelle vere
// sono di altri. I conti sono riscritti a mano, con i prezzi del catalogo.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { LotsPage } from '@/shared/pages/lots'
import type { ReplacePage } from '@/shared/pages/replace'
import type { RoomPage, RoomsPage } from '@/shared/pages/rooms'
import { roomNumber } from '@/shared/rooms'
import { PAGES, readPage } from '@/stand-in/rules'
import { HIDDEN, ask, does, idAt, newShop } from './fake-shop'

const FRIDGE = 8

test('formati.md, 6: i terreni dell’esempio, con 12.400 €: due piccoli e due medi si comprano, gli altri hanno il lucchetto', () => {
  const { full, empty } = PAGES.lots
  assert.deepEqual(full.lots.map(({ lot, width, depth, cells, price, after, open, can }) => [lot, width, depth, cells, price, after, open, can.buy]), [
    [1, 12, 18, 216, 300_000, 940_000, true, null], [2, 12, 18, 216, 300_000, 940_000, true, null],
    [3, 24, 30, 720, 1_000_000, 240_000, true, null], [4, 24, 30, 720, 1_000_000, 240_000, true, null],
    [5, 36, 48, 1_728, 3_000_000, null, false, { code: 'lot.apart' }], [6, 36, 48, 1_728, 3_000_000, null, false, { code: 'lot.apart' }],
    [7, 120, 36, 4_320, 8_000_000, null, false, { code: 'lot.apart' }],
  ])
  assert.deepEqual(empty.lots, [])
})

test('formati.md, 2: nel negozio finto un terreno si compra dal tablet, e con il primo medio si apre quello grande accanto', () => {
  const shop = Object.assign(newShop(), { balance: 1_240_000 }), lots = () => ask<LotsPage>(shop, 'lots').lots
  assert.deepEqual(shop.apply({ do: 'lot.buy', lot: 5, cost: 3_000_000 }), { ok: false, why: { code: 'lot.apart' } })
  assert.deepEqual(shop.apply({ do: 'lot.buy', lot: 3, cost: 900_000 }), { ok: false, why: { code: 'cost.changed', now: 1_000_000 } })
  does(shop, { do: 'lot.buy', lot: 3, cost: 1_000_000 })
  assert.deepEqual([shop.balance, shop.structure.lots], [240_000, [0, 3]])
  // un terreno che tocca non ha il lucchetto anche se costa troppo: si legge quanto manca
  assert.deepEqual(lots().map(({ lot, open, can }) => [lot, open, can.buy]), [
    [1, true, { code: 'money.short', missing: 60_000 }], [2, true, { code: 'money.short', missing: 60_000 }], [4, true, { code: 'money.short', missing: 760_000 }],
    [5, true, { code: 'money.short', missing: 2_760_000 }], [6, false, { code: 'lot.apart' }], [7, true, { code: 'money.short', missing: 7_760_000 }],
  ])
  assert.deepEqual(shop.apply({ do: 'lot.buy', lot: 3, cost: 1_000_000 }), { ok: false, why: HIDDEN })
})

test('formati.md, 6: il numero di una stanza conta quelle con lo stesso uso, e se è l’unica non c’è', () => {
  const uses = ['sales', 'back', 'dock', 'sales', 'sales'] as const
  assert.deepEqual(uses.map((_, index) => roomNumber(uses, index + 1)), [1, null, null, 2, 3])
  const shop = newShop()
  assert.deepEqual(ask<RoomsPage>(shop, 'rooms').rooms, PAGES.rooms.empty.rooms)
  for (const { page } of [PAGES.rooms.full, PAGES.rooms.empty]) assert.equal(page, 'rooms')
  assert.deepEqual(PAGES.rooms.full.rooms.map(({ number }) => number), [1, null, null, 2])
  // la sala ha una cassa, e un retro non la può avere; lo scarico non cambia mai
  assert.deepEqual([1, 2, 3].map((of) => ask<RoomPage>(shop, 'room', { of }).can.change?.code ?? null), ['room.cannotHold', null, 'impossible'])
  assert.equal(readPage(shop, { page: 'room', of: 9 }), null)
})

test('formati.md, 6: «Sostituisci» dell’esempio: un frigo da 1.250 € al posto di uno che ne rende 300 costa 950 €, e di 1.180 ne restano 230', () => {
  const { quote, back } = PAGES.replace.full
  assert.deepEqual([back, quote?.price, quote?.pays, quote?.after], [30_000, 125_000, 95_000, 23_000])
})

test('formati.md, 2: nel negozio finto il frigo nuovo prende il posto del vecchio con una mossa sola, e si paga la differenza', () => {
  const shop = newShop(), old = idAt(shop, FRIDGE), { model, place } = shop.piece(FRIDGE).look
  assert.equal(model, 'fridge-double-door')
  const { items, quote, back } = ask<ReplacePage>(shop, 'replace', { of: old, model: 'fridge-single-door' })
  assert.ok(items.every((item) => item.model !== model))
  // il latte e il burro che ha dentro nel retro non trovano posto: prima si svuota
  assert.deepEqual(shop.apply({ do: 'furniture.replace', furniture: old, model: 'fridge-single-door', place, cost: 100_000, value: 37_500 }).ok, false)
  shop.piece(FRIDGE).look.shelves.forEach((_, index) => shop.setShelf({ slot: FRIDGE, shelf: index + 1 }, { product: null, units: 0 }))
  // ne tornano 375 e il piccolo ne costa 1.000
  assert.deepEqual([back, quote?.price, quote?.pays, quote?.after], [37_500, 100_000, 62_500, 245_000 - 62_500])
  const made = does(shop, { do: 'furniture.replace', furniture: old, model: 'fridge-single-door', place, cost: 100_000, value: 37_500 })
  assert.deepEqual([shop.byId(old), shop.byId(made)?.look.model, shop.byId(made)?.look.place, shop.balance], [undefined, 'fridge-single-door', place, 245_000 - 62_500])
})
