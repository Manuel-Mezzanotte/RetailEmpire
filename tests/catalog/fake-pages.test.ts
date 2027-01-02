// Le pagine del giro 1 nelle regole finte (docs/tecnica/formati.md, 6). I nomi delle prove non hanno codici di regole: quelle vere, che
// riempiono le stesse pagine, sono ancora da costruire.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { getFurniture, getProduct } from '@/catalog'
import { lot, type CatalogId } from '@/shared/basics'
import type { PageBase } from '@/shared/pages'
import type { BarPage } from '@/shared/pages/bar'
import type { BuildPage } from '@/shared/pages/build'
import type { FurniturePage, ThingPage } from '@/shared/pages/furniture'
import type { ParcelPage } from '@/shared/pages/parcel'
import type { Saying } from '@/shared/pages/saying'
import { FakeShop, PAGES, readPage } from '@/stand-in/rules'
import { cards, sayCard, sayReason, type Language } from '@/text'
import { GAME, connect } from './fake-wire'

const MINUTE = 1000, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const ask = <Page extends PageBase>(shop: FakeShop, page: string, of?: number | string): Page | null => readPage(shop, { page, ...(of === undefined ? {} : { of }) }) as Page | null
/** Compra un arredo, e rende il suo id. */
function buy(shop: FakeShop, model: string, col: number, row: number): number {
  const reply = shop.apply({ do: 'furniture.buy', model, place: { ...lot(col, row), facing: 2 }, cost: getFurniture(model).price })
  assert.ok(reply.ok && reply.made !== undefined)
  return reply.made
}

test('formati.md, 6: la barra è quella disegnata in SC-28, e quella vuota è il primo minuto di una partita', () => {
  assert.deepEqual(PAGES.bar.full, {
    page: 'bar', at: 33 * DAY + 11 * HOUR + 24 * MINUTE, minute: 33 * DAY + 11 * HOUR + 24 * MINUTE, day: 34, year: 1, paused: false, state: 'open', balance: 3_648_000,
    level: 12, xp: 1450, xpNeeded: 2000, points: 4, avatar: 1, toReorder: 3,
    // l'avviso nuovo è l'esempio di formati.md, 7: è nato in quel minuto
    bell: {
      unread: 3, worst: 'warning',
      fresh: [{ id: 5120, code: 'product.missing', level: 'warning', about: 'fresh-milk', data: { then: 'restock' }, since: 48_204_000, until: null, read: false, goTo: { furniture: 1042 } }],
    },
  })
  assert.deepEqual(PAGES.bar.empty, {
    page: 'bar', at: 7 * HOUR, minute: 7 * HOUR, day: 1, year: 1, paused: true, isNew: true, state: 'closed', balance: 150_000, level: 1, xp: 0, xpNeeded: 130, points: 0, avatar: 1,
    bell: { unread: 0, worst: null, fresh: [] },
  })
})

test('formati.md, 6: la barra segue il negozio: il minuto, la pausa, il saldo e gli XP degli scontrini', () => {
  const shop = new FakeShop(GAME), bar = (): BarPage => ask<BarPage>(shop, 'bar')!
  assert.deepEqual([bar().day, bar().minute, bar().paused, bar().balance, bar().xp], [3, 2 * DAY + 10 * HOUR, true, 245_000, 1450])
  shop.apply({ do: 'time.pause', on: false })
  shop.advance(shop.now + 90_500)
  const { at, minute, paused, balance, xp } = bar()
  assert.equal(at, 2 * DAY + 11 * HOUR + 30 * MINUTE + 500)
  assert.equal(minute, 2 * DAY + 11 * HOUR + 30 * MINUTE)
  assert.equal(paused, false)
  assert.equal(balance, shop.balance)
  // 2 XP a scontrino, contati a mano dalle novità
  const receipts = shop.takeFrame().changes.filter(({ is }) => is === 'receipt').length
  assert.ok(receipts > 3)
  assert.equal(xp, 1450 + 2 * receipts)
  // il giorno 57 è dell'anno 2 (PA-52)
  shop.now = 56 * DAY
  assert.deepEqual([bar().day, bar().year], [57, 2])
  shop.now -= 1
  assert.deepEqual([bar().day, bar().year], [56, 1])
})

test('formati.md, 6: con il tempo che va la barra torna una volta al minuto, non di più', async (t) => {
  const { client, ask: wait4, wait } = await connect(t)
  await wait4(client.open({ start: GAME }), 10)
  const bars: BarPage[] = []
  client.watch<BarPage>({ page: 'bar' }, (page) => { if (page) bars.push(page) })
  await wait(500)
  assert.equal(bars.length, 1)
  await wait4(client.send({ do: 'time.pause', on: false }))
  const before = bars.length
  await wait(4000)
  // la prima dice che la pausa è finita, poi una per ogni minuto cominciato
  assert.deepEqual(bars.slice(before).map(({ minute, paused }) => [(minute - bars[0].minute) / MINUTE, paused]), [[0, false], [1, false], [2, false], [3, false], [4, false]])
})

test('formati.md, 6: in Costruisci ci sono i ventisei arredi che oggi si comprano, con quanto manca a chi non può comprarli', () => {
  // arredi.csv, nell'ordine dei codici: gli otto della fase 1, e i diciotto del giro 1 della fase 2
  const prices: readonly (readonly [CatalogId, number])[] = [
    ['wall-shelf-small', 150], ['wall-shelf-large', 380], ['wall-shelf-tall', 620], ['display-shelf-low', 260], ['gondola-small', 350], ['gondola-large', 1450], ['gondola-low', 300],
    ['corner-shelf-inner', 240], ['corner-shelf-outer', 220], ['end-cap', 320], ['pegboard-panel', 260], ['basket-shelf', 420], ['slanted-shelf', 520], ['heavy-duty-shelf', 780], ['split-shelf', 690],
    ['fridge-single-door', 1000], ['fridge-double-door', 1250], ['checkout-compact', 600], ['storage-rack-small', 260], ['cold-storage-rack', 900],
    ['basket-stand-small', 500], ['rolling-basket-stack', 500], ['cart-row', 2000], ['kids-cart-row', 420], ['cart-row-large', 2000], ['basket-stand-large', 500],
  ]
  const read = ({ items }: BuildPage) => items.map(({ model, price, can }) => [model, price / 100, can.buy])
  const missing = (euros: number) => ({ code: 'money.short', missing: euros * 100 })
  assert.deepEqual(read(PAGES.build.full), prices.map(([model, price]) => [model, price, price > 900 ? missing(price - 900) : null]))
  assert.deepEqual(read(PAGES.build.empty), prices.map(([model, price]) => [model, price, missing(price)]))
  const shop = new FakeShop(GAME)
  assert.ok(ask<BuildPage>(shop, 'build')!.items.every(({ can }) => can.buy === null))
  shop.balance = 25_999
  assert.deepEqual(ask<BuildPage>(shop, 'build')!.items.filter(({ can }) => can.buy === null).map(({ model }) => model), ['wall-shelf-small', 'corner-shelf-inner', 'corner-shelf-outer'])
  assert.ok([PAGES.build.full, PAGES.build.empty, ask<BuildPage>(shop, 'build')!].every(({ quote }) => quote === null))
})

test('formati.md, 6: il preventivo di un arredo ha il saldo dopo, la consegna, il montaggio e dove va', () => {
  const { quote, items } = PAGES.quote.full
  assert.deepEqual(items, [])
  // SO-E8: con sette scaffali restano 450 €, che non bastano per una cassa
  assert.deepEqual(quote, {
    model: 'wall-shelf-small', price: 15_000, can: { buy: null }, after: 45_000,
    delivery: HOUR, building: 15 * MINUTE, goes: 'sales', short: 'checkout',
  })
  assert.deepEqual(PAGES.quote.empty.quote, {
    model: 'fridge-single-door', price: 100_000, can: { buy: { code: 'money.short', missing: 10_000 } }, after: null,
    delivery: 2 * HOUR, building: 30 * MINUTE, goes: 'sales', short: null,
  })
  const shop = new FakeShop(GAME), of = (model: string) => ask<BuildPage>(shop, 'build', model)?.quote
  // CO-E17: con 1.500 € una cassa ne lascia 900, e la seconda 300; con 300 € la terza non si può
  shop.balance = 150_000
  assert.deepEqual([of('checkout-compact')?.after, of('checkout-compact')?.can.buy], [90_000, null])
  shop.balance = 90_000
  assert.deepEqual([of('checkout-compact')?.after, of('checkout-compact')?.can.buy], [30_000, null])
  shop.balance = 30_000
  assert.deepEqual([of('checkout-compact')?.after, of('checkout-compact')?.can.buy], [null, { code: 'money.short', missing: 30_000 }])
  shop.balance = 60_000
  assert.equal(of('checkout-compact')?.after, 0)
  const goes = of('storage-rack-small')?.goes
  assert.equal(goes, 'backGround')
  assert.equal(sayReason({ code: 'place.wrongRoom', needs: goes }, 'it'), 'Va nel retro, al piano terra')
  // un posto auto si compra dalla fase 2, e un prodotto non è un arredo
  assert.deepEqual([of('parking-space'), of('spaghetti')], [undefined, undefined])
})

test('formati.md, 6: un arredo comprato si chiede sempre come `furniture`: prima è una sagoma, poi un pacco', () => {
  const shop = new FakeShop(GAME), id = buy(shop, 'wall-shelf-small', 12, 5), card = (): ParcelPage => ask<ParcelPage>(shop, 'furniture', id)!
  assert.deepEqual(card(), {
    page: 'parcel', at: shop.now, id, model: 'wall-shelf-small', number: 14, says: { code: 'parcel.onTheWay', left: 30 * MINUTE }, coming: false, paid: 15_000, resale: 4_500,
    can: { build: { code: 'impossible' }, move: null, sell: { code: 'sell.onTheWay' } },
  })
  // un minuto cominciato conta intero
  shop.advance(shop.now + 100)
  assert.deepEqual(card().says, { code: 'parcel.onTheWay', left: 30 * MINUTE })
  shop.advance(shop.now + 900)
  assert.deepEqual(card().says, { code: 'parcel.onTheWay', left: 29 * MINUTE })
  shop.advance(shop.now + 29 * MINUTE)
  assert.deepEqual(card().says, { code: 'parcel.toBuild', left: 15 * MINUTE })
  assert.deepEqual(card().can, { build: null, move: null, sell: null })
})

test('formati.md, 6: la scheda aperta cambia da sola, e in pausa dice subito la sagoma', async (t) => {
  const { client, ask: wait4, wait } = await connect(t)
  await wait4(client.open({ start: GAME }), 10)
  const bought = await wait4(client.send({ do: 'furniture.buy', model: 'checkout-compact', place: { ...lot(12, 5), facing: 1 }, cost: 60_000 }))
  assert.ok(bought.ok && bought.made !== undefined)
  const cards: (ThingPage | null)[] = []
  client.watch<ThingPage>({ page: 'furniture', of: bought.made }, (page) => cards.push(page))
  await wait(200)
  assert.deepEqual(cards.map((card) => card && [card.page, card.number, card.says.code]), [['parcel', 3, 'parcel.onTheWay']])
  await wait4(client.send({ do: 'time.pause', on: false }))
  await wait(31_000)
  assert.equal(cards.at(-1)?.says.code, 'parcel.toBuild')
  // una volta al minuto, e una quando il pacco arriva
  assert.ok(cards.length >= 30 && cards.length <= 34, `${cards.length} schede in mezza ora`)
})

test('formati.md, 6: la prima riga di una scheda comincia dal problema; se non c’è, dice che va tutto bene', () => {
  const shop = new FakeShop(GAME), says = (slot: number) => ask<FurniturePage>(shop, 'furniture', shop.piece(slot).look.id)!.says
  assert.deepEqual(says(8), { code: 'product.missing', product: 'butter' })
  assert.deepEqual(says(2), { code: 'nothing.missing' })
  assert.deepEqual(says(rack(shop, 5).slot), { code: 'modules.room' })
  const change = (slot: number, shelves: FurnitureShelves): void => { const piece = shop.piece(slot); piece.look = { ...piece.look, shelves } }
  change(2, [{ product: null, units: 0 }])
  assert.deepEqual(says(2), { code: 'shelves.free' })
  change(rack(shop, 5).slot, [{ product: 'spaghetti', units: 100 }, { product: 'spaghetti', units: 100 }])
  assert.deepEqual(says(rack(shop, 5).slot), { code: 'modules.full' })
  change(rack(shop, 5).slot, [{ product: 'spaghetti', units: 100 }, { product: 'spaghetti', units: 99 }])
  assert.deepEqual(says(rack(shop, 5).slot), { code: 'modules.room' })
})
type FurnitureShelves = ReturnType<FakeShop['piece']>['look']['shelves']
/** Lo scaffale industriale piccolo con quel numero. */
const rack = (shop: FakeShop, number: number) => [...shop.pieces.values()].find(({ look }) => look.model === 'storage-rack-small' && look.number === number)!

test('formati.md, 6: «Rifornisci» e «Libera» guardano il cartellino, non i pezzi che ci sono sopra', () => {
  const shop = new FakeShop(GAME), piece = shop.piece(2), { id } = piece.look
  const card = (shelf: { readonly product: string | null; readonly units: number; readonly label?: string | null }) => {
    piece.look = { ...piece.look, shelves: [shelf] as FurnitureShelves }
    const { product, label, units, can: { restock, free, takeBack } } = ask<FurniturePage>(shop, 'furniture', id)!.shelves[0]
    return { product, label, units, restock, free, takeBack }
  }
  const nothing = (product: string) => ({ code: 'restock.nothing', product }), hidden = { code: 'impossible' }
  // uno scaffale 001 tiene 30 pacchi di spaghetti (SO-E7), e in magazzino ce ne sono altri
  assert.deepEqual(card({ product: 'spaghetti', units: 30 }), { product: 'spaghetti', label: 'spaghetti', units: 30, restock: { code: 'restock.full' }, free: null, takeBack: null })
  assert.equal(card({ product: 'spaghetti', units: 29 }).restock, null)
  // un modulo che aspetta gli spaghetti ma è vuoto non basta
  rack(shop, 1).look = { ...rack(shop, 1).look, shelves: [{ product: 'spaghetti', units: 0 }, { product: null, units: 0 }] }
  assert.deepEqual(card({ product: 'spaghetti', units: 29 }).restock, nothing('spaghetti'))
  // il couscous sta solo in sala, finché non lo scarica un camion
  assert.deepEqual(card({ product: 'couscous', units: 4 }).restock, nothing('couscous'))
  shop.dock[0] = { product: 'couscous', units: 10 }
  assert.equal(card({ product: 'couscous', units: 4 }).restock, null)
  // ME-50: il cartellino è già di un altro prodotto, e i trenta pacchi di prima sono ancora lì
  assert.deepEqual(card({ product: 'spaghetti', units: 30, label: 'rice' }), { product: 'spaghetti', label: 'rice', units: 30, restock: null, free: null, takeBack: null })
  assert.deepEqual(card({ product: 'spaghetti', units: 30, label: 'polenta' }).restock, nothing('polenta'))
  // ME-49: cartellino tolto con dei pezzi ancora sopra: non se ne portano altri
  assert.deepEqual(card({ product: 'spaghetti', units: 5, label: null }), { product: 'spaghetti', label: null, units: 5, restock: hidden, free: hidden, takeBack: null })
  assert.deepEqual(card({ product: 'polenta', units: 0 }), { product: 'polenta', label: 'polenta', units: 0, restock: nothing('polenta'), free: null, takeBack: { code: 'takeBack.nothing' } })
  assert.deepEqual(card({ product: null, units: 0 }), { product: null, label: null, units: 0, restock: hidden, free: hidden, takeBack: { code: 'takeBack.nothing' } })
})

test('formati.md, 6: il ripiano di una cassa è uno come gli altri, ma ha acceso solo «Rifornisci»', () => {
  const shop = new FakeShop(GAME), hidden = { code: 'impossible' }, card = () => ask<FurniturePage>(shop, 'furniture', shop.piece(0).look.id)!
  const { can, ...rest } = card().shelves[0]
  assert.deepEqual([card().says, rest], [{ code: 'nothing.missing' }, { product: 'paper-bags', label: 'paper-bags', units: 340, holds: 500, missing: false }])
  assert.deepEqual(can, { restock: { code: 'restock.nothing', product: 'paper-bags' }, assign: hidden, free: hidden, takeBack: hidden })
  shop.dock[0] = { product: 'paper-bags', units: 100 }
  assert.equal(card().shelves[0].can.restock, null)
})

test('formati.md, 6: gli esempi tornano con il catalogo: quanto ci sta, quanto torna, e un motivo solo quando non si può', () => {
  for (const [name, { full, empty }] of Object.entries(PAGES)) for (const page of [full, empty] as readonly PageBase[]) {
    if (page.page !== 'furniture' && page.page !== 'parcel') continue
    const { model, paid, resale } = page as ThingPage, { price, space, shelves } = getFurniture(model)
    assert.deepEqual([paid, resale], [price, price * 0.3], name)
    if (page.page !== 'furniture') continue
    const card = page as FurniturePage
    assert.equal(card.shelves.length, shelves, name)
    for (const { product, units, holds, label, can } of card.shelves) {
      assert.equal(holds, product ? Math.floor(space / getProduct(product).size) : 0, `${name}, ${product}`)
      assert.ok(units <= holds)
      assert.equal(can.free === null, label !== null, `${name}: «Libera» c’è solo se c’è un cartellino`)
    }
  }
})

test('formati.md, 6: con l’esempio acceso ogni domanda riceve quello che le tocca', () => {
  const shop = new FakeShop(GAME), id = buy(shop, 'gondola-small', 12, 5), of = (slot: number): number => shop.piece(slot).look.id
  const example = (page: string, thing?: number | string) => (['full', 'empty'] as const).map((which) => readPage(shop, { page, ...(thing === undefined ? {} : { of: thing }) }, which))
  const both = ({ full, empty }: { readonly full: PageBase; readonly empty: PageBase }) => [full, empty]
  assert.deepEqual(example('bar'), both(PAGES.bar))
  assert.deepEqual(example('build'), both(PAGES.build))
  assert.deepEqual(example('build', 'gondola-small'), both(PAGES.quote))
  assert.deepEqual(example('furniture', of(8)), both(PAGES.furniture))
  assert.deepEqual(example('furniture', of(21)), both(PAGES.modules))
  assert.deepEqual(example('furniture', id), both(PAGES.parcel))
  assert.equal(readPage(shop, { page: 'furniture', of: 99_999 }), null)
})

test('formati.md, 6: le frasi della prima riga sono quelle della tabella, una per codice', () => {
  // lo spazio che non va a capo si legge come uno normale
  const say = (says: Saying, language: Language): string => sayCard(says, language).replaceAll('\u00a0', ' ')
  const said: readonly Saying[] = [
    { code: 'parcel.onTheWay', left: 2 * HOUR }, { code: 'parcel.toBuild', left: 15 * MINUTE }, { code: 'product.missing', product: 'butter' },
    { code: 'bags.missing' }, { code: 'checkout.unserved', waiting: 3 }, { code: 'shelves.free' }, { code: 'nothing.missing' }, { code: 'modules.room' }, { code: 'modules.full' },
    { code: 'owner.idle' }, { code: 'owner.going' }, { code: 'owner.build', furniture: { id: 71, model: 'wall-shelf-small', number: 2 } },
    ...(['owner.restock', 'owner.takeBack', 'owner.putBack', 'owner.store'] as const).map((code) => ({ code, product: 'butter' })),
    ...(['owner.serve', 'owner.finishing'] as const).map((code) => ({ code, furniture: { id: 60, model: 'checkout-compact', number: 1 } })),
    { code: 'dock.holding', crates: 2 }, { code: 'dock.full' }, { code: 'dock.crates', crates: 5 }, { code: 'dock.empty' },
    { code: 'truck.brings', crates: 3 }, { code: 'truck.holding', crates: 2 },
    // sono le frasi di SC-134, PA-63 e PA-64; il giorno 8 è un lunedì
    { code: 'shop.openUntil', at: 20 * HOUR, today: true }, { code: 'shop.openAlways' }, { code: 'shop.closedUntil', closing: false, at: 7 * DAY + 8 * HOUR, today: false },
    { code: 'shop.closedAlways', closing: false }, { code: 'shop.notYetOpened' }, { code: 'shop.cannotOpen', closing: false, why: { code: 'open.noCheckout' } },
  ]
  const [, table] = readFileSync('docs/tecnica/formati.md', 'utf8').split('| Codice di `says` | Dati | La frase |\n|---|---|---|\n')
  const rows = table.split('\n\n')[0].split('\n').map((row) => row.split(' | '))
  assert.deepEqual(rows.flatMap(([codes]) => [...codes.matchAll(/`(.+?)`/g)].map(([, code]) => code)), said.map(({ code }) => code))
  assert.deepEqual(rows.flatMap(([, , phrases]) => [...phrases.matchAll(/«(.+?)»/g)].map(([, phrase]) => phrase)), said.map((says) => say(says, 'it')))
  assert.deepEqual(Object.keys(cards.it.says.words), said.map(({ code }) => code))
  assert.equal(say({ code: 'parcel.toBuild', left: 1 }, 'it'), 'Da montare: 1 minuto.')
  assert.equal(say({ code: 'parcel.toBuild', left: 90 * MINUTE }, 'en'), 'To assemble: 1 hour 30 minutes.')
  assert.equal(say({ code: 'product.missing', product: 'butter' }, 'en'), 'Butter: none on the sales floor.')
  assert.equal(say({ code: 'dock.crates', crates: 1 }, 'it'), 'Qui c’è 1 collo.')
  assert.equal(say({ code: 'dock.holding', crates: 1 }, 'it'), '1 collo è rimasto sul camion: fai posto e scende da solo.')
  assert.equal(say({ code: 'truck.brings', crates: 1 }, 'en'), 'It’s bringing 1 crate.')
})

test('formati.md, 6: fino a quando il negozio resta com’è, oggi o un altro giorno, anche a mezzanotte e mentre chiude', () => {
  const both = (says: Saying): string[] => [sayCard(says, 'it'), sayCard(says, 'en')]
  // il giorno 6 è un sabato: le sue 24:00 e le 00:00 della domenica sono lo stesso istante
  const midnight = 6 * DAY
  assert.deepEqual([both({ code: 'shop.openUntil', at: midnight, today: true }), both({ code: 'shop.openUntil', at: midnight, today: false })], [
    ['Aperto fino a mezzanotte.', 'Open until midnight.'], ['Aperto fino alla mezzanotte di sabato.', 'Open until midnight on Saturday.'],
  ])
  assert.deepEqual(both({ code: 'shop.closedUntil', closing: false, at: midnight, today: false }), ['Chiuso. Riapre domenica alle 00:00.', 'Closed. Reopens Sunday at 00:00.'])
  assert.deepEqual(both({ code: 'shop.openUntil', at: midnight + 30 * MINUTE, today: false }), ['Aperto fino a domenica alle 00:30.', 'Open until Sunday at 00:30.'])
  assert.deepEqual(both({ code: 'shop.openUntil', at: 20 * HOUR, today: true }), ['Aperto fino alle 20:00.', 'Open until 20:00.'])
  assert.deepEqual(both({ code: 'shop.closedUntil', closing: true, at: 15 * HOUR, today: true }), ['In chiusura. Riapre alle 15:00.', 'Closing. Reopens at 15:00.'])
  assert.deepEqual(both({ code: 'shop.closedAlways', closing: true }), ['In chiusura. Poi resta chiuso finché non premi “Apri ora”.', 'Closing. Then it stays closed until you press “Open now”.'])
  assert.deepEqual(both({ code: 'shop.cannotOpen', closing: true, why: { code: 'open.noBags', then: 'restock' } }), [
    'In chiusura. Per aprire servono le buste di carta: sono nel retro, rifornisci la cassa.', 'Closing. To open, you need paper bags: they’re in the back room, restock the checkout.',
  ])
})
