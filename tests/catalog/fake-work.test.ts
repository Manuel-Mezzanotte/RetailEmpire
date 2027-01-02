// I lavori del proprietario finto (docs/TECNICA.md, 11): montare, rifornire, riportare indietro, sistemare lo scarico. I nomi delle prove
// non hanno codici di regole: quelle vere sono di altri. I tempi sono quelli di ME-63, riscritti a mano.
import assert from 'node:assert/strict'
import test from 'node:test'
import { getGoods } from '@/catalog'
import { lot } from '@/shared/basics'
import type { Facing, Slot } from '@/shared/basics'
import type { Command, OwnerWork } from '@/shared/commands'
import { ACTION, NONE, readSegments, type FurnitureLook, type Segment } from '@/shared/frame'
import type { DockPage } from '@/shared/pages/dock'
import type { FurniturePage } from '@/shared/pages/furniture'
import type { OwnerPage } from '@/shared/pages/owner'
import type { ParcelPage } from '@/shared/pages/parcel'
import type { FakeShop } from '@/stand-in/rules'
import { HIDDEN, MINUTE, ask, blockOf, does, gestures, idAt, instead, newShop, parcelAt, run, runUntil, untilIdle, works } from './fake-shop'

/** Dei ripiani che i clienti non toccano: prima svuotano quello comprato per primo. */
const RICE: Slot = 15, RICE_MODULE: Slot = 22, SPAGHETTI: Slot = 14, SPARE_MODULE: Slot = 24, PUDDING: Slot = 9, SUGAR_AND_FLOUR: Slot = 18
const shelf = (shop: FakeShop, slot: Slot, number = 1) => { const { product, units, label } = shop.piece(slot).look.shelves[number - 1]; return { product, units, ...(label === undefined ? {} : { label }) } }
const owner = (shop: FakeShop): OwnerPage => ask<OwnerPage>(shop, 'owner')
const card = (shop: FakeShop, slot: Slot): FurniturePage => ask<FurniturePage>(shop, 'furniture', { of: idAt(shop, slot) })
const isDoing = (shop: FakeShop, action: number): boolean => shop.person(0).doing.action === action

test('TECNICA 11: il proprietario va al pacco, lo monta nei minuti del catalogo, e la scheda conta quelli che restano', () => {
  const shop = newShop(), id = parcelAt(shop, 'wall-shelf-small'), parcel = (): ParcelPage => ask<ParcelPage>(shop, 'furniture', { of: id })
  assert.deepEqual([parcel().coming, parcel().can.build, parcel().says], [false, null, { code: 'parcel.toBuild', left: 15 * MINUTE }])
  works(shop, { kind: 'build', furniture: id })
  // già dal clic: «Monta» sparisce, e la scheda del proprietario dice che cosa fa
  assert.deepEqual([parcel().coming, parcel().can.build], [true, HIDDEN])
  assert.deepEqual([owner(shop).says, owner(shop).can], [{ code: 'owner.build', furniture: { id, model: 'wall-shelf-small', number: 14 } }, { stop: null, putBack: HIDDEN }])
  runUntil(shop, 'comincia a montare', () => isDoing(shop, ACTION.build))
  const left = new Set<number>()
  const news = runUntil(shop, 'è pronto', () => { const page = ask<ParcelPage | FurniturePage>(shop, 'furniture', { of: id }); if (page.says.code === 'parcel.toBuild') left.add(page.says.left / MINUTE); return page.page === 'furniture' }, 16)
  assert.deepEqual([...left], [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
  // un arredo pronto non dice più quanto è montato, e i suoi ripiani sono liberi
  const { state, built, shelves } = shop.byId(id)!.look
  assert.deepEqual([state, built, shelves], ['ready', undefined, [{ product: null, units: 0 }]])
  assert.ok(news.changes.some((change) => change.is === 'furniture' && change.now?.state === 'ready'))
  assert.deepEqual([shop.work, owner(shop).says], [null, { code: 'owner.idle' }])
})

test('TECNICA 11: mentre monta, lo stesso ordine non cambia niente; un altro lo interrompe subito, e la parte montata resta', () => {
  const shop = newShop(), id = parcelAt(shop, 'wall-shelf-small'), build = { kind: 'build', furniture: id } as const
  works(shop, build)
  const [{ action, lasts }] = gestures(runUntil(shop, 'comincia a montare', () => isDoing(shop, ACTION.build)))
  assert.deepEqual([action, lasts], [ACTION.build, 15])
  run(shop, 6)
  works(shop, build)
  assert.deepEqual(gestures(run(shop, 3)), [])
  // nove minuti su quindici: il 60%
  does(shop, { do: 'owner.go', to: lot(11, 13) })
  const { segments, changes } = run(shop, 0.1)
  assert.equal(segments.find(({ who }) => who === 0)?.atOnce, true)
  assert.ok(changes.some((change) => change.is === 'furniture' && change.now?.built === 606))
  assert.deepEqual(ask<ParcelPage>(shop, 'furniture', { of: id }).says, { code: 'parcel.toBuild', left: 6 * MINUTE })
  assert.equal(ask<ParcelPage>(shop, 'furniture', { of: id }).can.build, null)
  // ricomincia da lì
  works(shop, build)
  const [again] = gestures(runUntil(shop, 'riprende', () => isDoing(shop, ACTION.build)))
  assert.equal(again.lasts, 6)
  untilIdle(shop)
  assert.equal(shop.byId(id)?.look.state, 'ready')
})

test('TECNICA 11: un pacco spostato mentre lo si monta si raggiunge e si continua; venduto, il lavoro finisce', () => {
  const shop = newShop(), id = parcelAt(shop, 'wall-shelf-small'), slot = shop.byId(id)!.slot
  works(shop, { kind: 'build', furniture: id })
  // mentre ci va, e poi mentre lo monta
  run(shop, 1)
  does(shop, { do: 'furniture.move', furniture: id, place: { ...lot(12, 6), facing: 2 } })
  runUntil(shop, 'comincia a montare', () => isDoing(shop, ACTION.build))
  assert.equal(Math.abs(shop.person(0).cell.col - lot(12, 6).col) + Math.abs(shop.person(0).cell.row - lot(12, 6).row), 1)
  run(shop, 5)
  does(shop, { do: 'furniture.move', furniture: id, place: { ...lot(12, 11), facing: 0 } })
  const news = runUntil(shop, 'riprende', () => isDoing(shop, ACTION.build) && shop.person(0).doing.start > shop.now - 200)
  const [again] = gestures(news)
  assert.ok(again.lasts > 9.8 && again.lasts <= 10 && again.furniture === slot, `mancavano dieci minuti: ${again.lasts}`)
  // accanto al posto nuovo
  assert.equal(Math.abs(shop.person(0).cell.col - lot(12, 11).col) + Math.abs(shop.person(0).cell.row - lot(12, 11).row), 1)
  const before = shop.balance
  does(shop, { do: 'furniture.sell', furniture: id, value: 4_500 })
  assert.equal(shop.balance, before + 4_500)
  run(shop, 0.2)
  assert.deepEqual([shop.work, shop.byId(id), owner(shop).says], [null, undefined, { code: 'owner.idle' }])
})

test('TECNICA 11: «Rifornisci» prende nel retro solo ciò che manca, e lo sistema con i tempi di ME-63', () => {
  const shop = newShop(), furniture = idAt(shop, RICE)
  assert.deepEqual(shelf(shop, RICE), { product: 'rice', units: 25 })
  works(shop, { kind: 'restock', furniture, shelves: [1] })
  assert.deepEqual([card(shop, RICE).coming, owner(shop).says], [true, { code: 'owner.restock', product: 'rice' }])
  const news = untilIdle(shop)
  // cinque pacchi da 100: un minuto per prenderli, mezzo più uno per metterli a posto
  assert.deepEqual(gestures(news), [
    { action: ACTION.crate, lasts: 1, puts: false, furniture: RICE_MODULE, shelf: 1, units: 5 }, { action: ACTION.stock, lasts: 1.5, puts: true, furniture: RICE, shelf: 1, units: 5 },
  ])
  assert.deepEqual([shelf(shop, RICE), shelf(shop, RICE_MODULE)], [{ product: 'rice', units: 30 }, { product: 'rice', units: 35 }])
  // chi l'ha fatto è scritto, così la vista muove i pezzi con lui
  assert.deepEqual(news.changes.flatMap((change) => (change.is === 'shelf' && change.by === 0 ? [[change.furniture, change.units]] : [])), [[RICE_MODULE, 35], [RICE, 30]])
  // cinque su dieci: mezzo collo
  assert.deepEqual(news.changes.flatMap((change) => (change.is === 'hands' && change.who === 0 ? [change.holds] : [])), [{ what: 'crate', products: ['rice'], fill: 2 }, null])
  assert.deepEqual(shop.apply({ do: 'owner.work', work: { kind: 'restock', furniture, shelves: [1] } }), { ok: false, why: { code: 'restock.full' } })
})

test('TECNICA 11: di un prodotto si riempie prima il ripiano più vuoto, e un collo può servirne due', () => {
  const shop = newShop()
  // il riso: 22 su 30, 25 su 30, 70 su 80
  works(shop, { kind: 'restockProduct', product: 'rice' })
  const [first, second, third] = gestures(runUntil(shop, 'sistema il secondo ripiano', () => isDoing(shop, ACTION.stock) && shop.person(0).doing.furniture === RICE))
  assert.deepEqual([first, second, third].map(({ action, furniture, units, lasts }) => [action, furniture, units, lasts]), [[ACTION.crate, RICE_MODULE, 10, 1], [ACTION.stock, 7, 8, 2.5], [ACTION.stock, RICE, 2, 1.5]])
})

test('TECNICA 11: dietro un’anta che gira ci vuole un minuto e mezzo in più, e un collo intero si vede pieno', () => {
  const shop = newShop()
  shop.dock[4] = { product: 'butter', units: 20 }
  works(shop, { kind: 'restock', furniture: idAt(shop, 8), shelves: [8] })
  const news = untilIdle(shop)
  // venti burri da 40: due minuti contando quello cominciato, più mezzo, più l'anta
  // allo scarico l'arredo non c'è: si dice in quale dei sei posti sta il collo, da 1
  assert.deepEqual(gestures(news), [{ action: ACTION.crate, lasts: 1, puts: false, furniture: NONE, shelf: 5, units: 20 }, { action: ACTION.stock, lasts: 4, puts: true, furniture: 8, shelf: 8, units: 20 }])
  assert.deepEqual(news.changes.flatMap((change) => (change.is === 'hands' && change.who === 0 ? [change.holds?.fill] : [])), [3, undefined])
  assert.deepEqual([shop.dock[4], shelf(shop, 8, 8)], [null, { product: 'butter', units: 20 }])
})

test('TECNICA 11: venduto il ripiano che sta riempiendo, ciò che ha in mano va negli altri di quel prodotto', () => {
  const shop = newShop()
  works(shop, { kind: 'restockProduct', product: 'rice' })
  runUntil(shop, 'sistema il primo ripiano', () => isDoing(shop, ACTION.stock))
  run(shop, 1)
  does(shop, { do: 'furniture.sell', furniture: idAt(shop, 7), value: 4_500 })
  // il gesto si ferma senza spostare niente
  run(shop, 0.1)
  assert.deepEqual([owner(shop).holds, shelf(shop, RICE_MODULE).units], [[{ product: 'rice', units: 10 }], 30 + 22])
  const [first, second] = gestures(untilIdle(shop))
  assert.deepEqual([first, second].map(({ action, furniture, units }) => [action, furniture, units]), [[ACTION.stock, RICE, 5], [ACTION.stock, 20, 5]])
  assert.deepEqual([shelf(shop, RICE).units, shelf(shop, 20).units], [30, 80])
})

test('TECNICA 11: un lavoro che non si può fare dice perché, e quello di prima va avanti', () => {
  const shop = newShop(), why = (work: OwnerWork) => { const reply = shop.apply({ do: 'owner.work', work }); return reply.ok ? null : reply.why }
  const ghost = does(shop, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(12, 5), facing: 2 }, cost: 15_000 })
  works(shop, { kind: 'restock', furniture: idAt(shop, SUGAR_AND_FLOUR), shelves: [2] })
  assert.deepEqual([why({ kind: 'build', furniture: ghost }), why({ kind: 'build', furniture: idAt(shop, RICE) }), why({ kind: 'build', furniture: 9_999 })], [HIDDEN, HIDDEN, { code: 'gone' }])
  assert.deepEqual([why({ kind: 'restock', furniture: 9_999, shelves: [1] }), why({ kind: 'restock', furniture: idAt(shop, RICE), shelves: [7] })], [{ code: 'gone' }, HIDDEN])
  // la cassa 2 ha già tutte le sue buste, e le buste non si riportano indietro
  assert.deepEqual([why({ kind: 'restock', furniture: idAt(shop, 1), shelves: [1] }), why({ kind: 'takeBack', furniture: idAt(shop, 1), shelves: [1] })], [{ code: 'restock.full' }, HIDDEN])
  assert.deepEqual([why({ kind: 'putBack' }), why({ kind: 'store' }), why({ kind: 'restockProduct', product: 'bananas' })], [{ code: 'putBack.nothing' }, { code: 'store.nothing' }, HIDDEN])
  // di freddo nel retro non c'è niente, e lo scarico è pieno
  shop.dock.fill({ product: 'pudding', units: 20 })
  assert.deepEqual([why({ kind: 'takeBack', furniture: idAt(shop, PUDDING), shelves: [10] }), why({ kind: 'takeBack', furniture: idAt(shop, 8), shelves: [8] })], [{ code: 'takeBack.noRoom', units: 13 }, { code: 'takeBack.nothing' }])
  // il ripiano del riso diventa del budino, ma il riso non ha dove andare: nel suo modulo ce ne sono già cento
  for (const [slot, one] of [[22, 1], [24, 2], [25, 1], [25, 2]] as const) shop.setShelf({ slot, shelf: one }, { product: 'rice', units: 100 })
  shop.setShelf({ slot: RICE, shelf: 1 }, { product: 'rice', units: 25, label: 'salt' })
  assert.deepEqual(why({ kind: 'restock', furniture: idAt(shop, RICE), shelves: [1] }), { code: 'takeBack.noRoom', units: 25 })
  assert.deepEqual([why({ kind: 'serve', station: idAt(shop, 1) }), owner(shop).says.code], [HIDDEN, 'owner.restock'])
  works(shop, { kind: 'serve', station: idAt(shop, 0) })
})

test('TECNICA 11: chi ha già della merce in mano la conta, prima di dire che un altro collo ci sta', () => {
  const shop = newShop()
  works(shop, { kind: 'restock', furniture: idAt(shop, RICE), shelves: [1] })
  runUntil(shop, 'ha il riso in mano', () => owner(shop).holds.length > 0)
  // in tutto il retro resta un modulo con cinque posti, e sono già di quelli che ha in mano
  shop.dock.fill({ product: 'pudding', units: 20 })
  for (const [slot, one] of [[24, 2], [25, 1], [25, 2]] as const) shop.setShelf({ slot, shelf: one }, { product: 'couscous', units: 1 })
  shop.setShelf({ slot: RICE_MODULE, shelf: 1 }, { product: 'rice', units: 95 })
  const back = { do: 'owner.work', work: { kind: 'takeBack', furniture: idAt(shop, 20), shelves: [1] } } as const
  assert.deepEqual(shop.apply(back), { ok: false, why: { code: 'takeBack.noRoom', units: 70 } })
  // con dieci, ne resta posto per altri cinque
  shop.setShelf({ slot: RICE_MODULE, shelf: 1 }, { product: 'rice', units: 90 })
  instead(shop, back.work)
  const taken = gestures(untilIdle(shop)).filter(({ furniture }) => furniture === 20)
  assert.deepEqual(taken.map(({ units }) => units), [5])
  assert.deepEqual([shelf(shop, RICE_MODULE).units, shelf(shop, 20).units], [100, 65])
})

test('TECNICA 11: un gesto lasciato a metà non sposta niente; ciò che ha in mano resta in mano, e si può riporre', () => {
  const shop = newShop(), furniture = idAt(shop, RICE)
  works(shop, { kind: 'restock', furniture, shelves: [1] })
  runUntil(shop, 'prende il riso', () => isDoing(shop, ACTION.crate))
  run(shop, 0.5)
  does(shop, { do: 'owner.stop' })
  const { segments } = run(shop, 2)
  // smette subito, senza finire il gesto
  assert.deepEqual(segments.filter(({ who }) => who === 0).map(({ action, atOnce }) => [action, atOnce]), [[ACTION.idle, true]])
  assert.deepEqual([shelf(shop, RICE_MODULE).units, owner(shop).holds, shop.person(0).holds], [40, [], null])

  works(shop, { kind: 'restock', furniture, shelves: [1] })
  runUntil(shop, 'sistema il riso', () => isDoing(shop, ACTION.stock))
  run(shop, 1)
  does(shop, { do: 'owner.stop' })
  run(shop, 1)
  assert.deepEqual([shelf(shop, RICE).units, owner(shop).holds, owner(shop).says], [25, [{ product: 'rice', units: 5 }], { code: 'owner.idle' }])
  assert.deepEqual(owner(shop).can, { stop: HIDDEN, putBack: null })
  works(shop, { kind: 'putBack' })
  assert.deepEqual([owner(shop).says, owner(shop).can], [{ code: 'owner.putBack', product: 'rice' }, { stop: null, putBack: HIDDEN }])
  untilIdle(shop)
  assert.deepEqual([shelf(shop, RICE_MODULE).units, owner(shop).holds, shop.person(0).holds], [40, [], null])
})

test('TECNICA 11: chi ha in mano altro prima lo rimette a posto, poi porta ciò che gli si chiede', () => {
  const shop = newShop()
  works(shop, { kind: 'restock', furniture: idAt(shop, RICE), shelves: [1] })
  runUntil(shop, 'ha il riso in mano', () => owner(shop).holds.length > 0)
  // di budino nel retro non ce n'è: rifiutato, e il riso va avanti
  const refused = shop.apply({ do: 'owner.work', work: { kind: 'restock', furniture: idAt(shop, PUDDING), shelves: [10] } })
  assert.deepEqual([refused, owner(shop).says], [{ ok: false, why: { code: 'restock.nothing', product: 'pudding' } }, { code: 'owner.restock', product: 'rice' }])
  instead(shop, { kind: 'restock', furniture: idAt(shop, SUGAR_AND_FLOUR), shelves: [2] })
  const done = gestures(untilIdle(shop)).map(({ action, furniture, shelf: number, units }) => [action, furniture, number, units])
  assert.deepEqual(done, [[ACTION.crate, RICE_MODULE, 1, 5], [ACTION.crate, RICE_MODULE, 2, 2], [ACTION.stock, SUGAR_AND_FLOUR, 2, 2]])
  assert.deepEqual([shelf(shop, RICE_MODULE), shelf(shop, SUGAR_AND_FLOUR, 2)], [{ product: 'rice', units: 40 }, { product: 'flour', units: 35 }])
})

test('TECNICA 11: «Riporta in magazzino» svuota un ripiano un collo alla volta, e il cartellino resta; con un’anta che gira ci vuole di più', () => {
  const shop = newShop()
  works(shop, { kind: 'takeBack', furniture: idAt(shop, RICE), shelves: [1] })
  assert.deepEqual(owner(shop).says, { code: 'owner.takeBack', product: 'rice' })
  const taken = gestures(untilIdle(shop))
  // 25 pacchi, dieci per collo: tre giri. Al posto dov'erano, e poi nel modulo del riso
  assert.deepEqual(taken.map(({ puts, furniture, units, lasts }) => [puts ? 'posa' : 'prende', furniture, units, lasts]), [
    ['prende', RICE, 10, 1], ['posa', RICE_MODULE, 10, 1], ['prende', RICE, 10, 1], ['posa', RICE_MODULE, 10, 1], ['prende', RICE, 5, 1], ['posa', RICE_MODULE, 5, 1],
  ])
  assert.deepEqual([shelf(shop, RICE), shelf(shop, RICE_MODULE)], [{ product: 'rice', units: 0 }, { product: 'rice', units: 65 }])
  assert.deepEqual(card(shop, RICE).shelves[0].can.takeBack, { code: 'takeBack.nothing' })
  // il budino sta in frigo, e nel retro non c'è un arredo freddo: finisce allo scarico
  works(shop, { kind: 'takeBack', furniture: idAt(shop, PUDDING), shelves: [10] })
  const [door, dock] = gestures(untilIdle(shop))
  assert.deepEqual([door, dock], [{ action: ACTION.crate, lasts: 2.5, puts: false, furniture: PUDDING, shelf: 10, units: 13 }, { action: ACTION.crate, lasts: 1, puts: true, furniture: NONE, shelf: 1, units: 13 }])
  assert.deepEqual(shop.dock[0], { product: 'pudding', units: 13 })
})

test('TECNICA 11: con un cartellino nuovo i pezzi di prima restano in vendita, finché chi porta la merce nuova non li riporta indietro', () => {
  const shop = newShop(), furniture = idAt(shop, SPAGHETTI)
  does(shop, { do: 'shelf.assign', furniture, shelves: [1], product: 'salt' })
  assert.deepEqual(shelf(shop, SPAGHETTI), { product: 'spaghetti', units: 30, label: 'salt' })
  works(shop, { kind: 'restock', furniture, shelves: [1] })
  const done = gestures(untilIdle(shop)).map(({ action, furniture: at, shelf: number, units }) => [action, at, number, units])
  // gli spaghetti in due giri (il loro modulo ha ancora posto per 40), poi il sale: 37 pacchi in due colli da 20
  assert.deepEqual(done, [
    [ACTION.crate, SPAGHETTI, 1, 20], [ACTION.crate, 21, 1, 20], [ACTION.crate, SPAGHETTI, 1, 10], [ACTION.crate, 21, 1, 10],
    [ACTION.crate, SPARE_MODULE, 1, 20], [ACTION.stock, SPAGHETTI, 1, 20], [ACTION.crate, SPARE_MODULE, 1, 17], [ACTION.stock, SPAGHETTI, 1, 17],
  ])
  assert.deepEqual([shelf(shop, SPAGHETTI), shelf(shop, SPARE_MODULE)], [{ product: 'salt', units: 37 }, { product: 'salt', units: 23 }])
  // «Libera»: senza cartellino e senza pezzi il ripiano è di nessuno
  does(shop, { do: 'shelf.assign', furniture, shelves: [1], product: null })
  assert.deepEqual(shelf(shop, SPAGHETTI), { product: 'salt', units: 37, label: null })
})

test('TECNICA 11: «Sistema» porta nei moduli ciò che ci entra, e lascia allo scarico il resto', () => {
  const shop = newShop(), dock = (): DockPage => ask<DockPage>(shop, 'dock')
  // i lavori a mano li chiede il giocatore: prima il proprietario ci pensa da sé
  does(shop, { do: 'owner.stop' })
  assert.deepEqual(dock().can.store, { code: 'store.nothing' })
  shop.dock[1] = { product: 'fresh-milk', units: 24 }
  assert.deepEqual(dock().can.store, { code: 'takeBack.noRoom', units: 24 })
  shop.dock[3] = { product: 'flour', units: 12 }
  assert.deepEqual([dock().can.store, dock().says], [null, { code: 'dock.crates', crates: 2 }])
  works(shop, { kind: 'store' })
  assert.deepEqual([dock().coming, dock().can.store, owner(shop).says], [true, HIDDEN, { code: 'owner.store', product: 'flour' }])
  const done = gestures(untilIdle(shop)).map(({ lasts, puts, furniture, shelf: number, units }) => [lasts, puts, furniture, number, units])
  assert.deepEqual(done, [[1, false, NONE, 4, 12], [1, true, RICE_MODULE, 2, 12]])
  assert.deepEqual([shop.dock[1], shop.dock[3], shelf(shop, RICE_MODULE, 2)], [{ product: 'fresh-milk', units: 24 }, null, { product: 'flour', units: 48 }])
})

test('TECNICA 11: arrivato dove lo si è mandato resta lì un poco, ma a un ordine risponde subito', () => {
  const shop = newShop(), to = lot(11, 13)
  does(shop, { do: 'owner.go', to })
  assert.equal(owner(shop).says.code, 'owner.going')
  untilIdle(shop)
  run(shop, 8)
  assert.deepEqual(shop.person(0).cell, to)
  works(shop, { kind: 'restock', furniture: idAt(shop, RICE), shelves: [1] })
  const [first] = run(shop, 0.2).segments.filter(({ who }) => who === 0)
  assert.equal(first?.action, ACTION.walk)
})

test('TECNICA 11: anche in pausa la lista si riempie e si riordina, e il primo comincia appena il tempo riparte', () => {
  const shop = newShop(), id = parcelAt(shop, 'wall-shelf-small')
  works(shop, { kind: 'restock', furniture: idAt(shop, RICE), shelves: [1] })
  works(shop, { kind: 'build', furniture: id })
  assert.equal(owner(shop).says.code, 'owner.restock')
  const [{ id: before }, { id: task }] = shop.list
  does(shop, { do: 'owner.sort', task, before })
  assert.equal(owner(shop).says.code, 'owner.build')
  does(shop, { do: 'owner.stop' })
  assert.deepEqual([owner(shop).says, shop.work], [{ code: 'owner.idle' }, null])
  works(shop, { kind: 'restock', furniture: idAt(shop, RICE), shelves: [1] })
  const done = gestures(untilIdle(shop))
  assert.deepEqual(done.map(({ action }) => action), [ACTION.crate, ACTION.stock])
})

test('TECNICA 11: i lavori si mettono in fila e si fanno uno dopo l’altro; «Servi» che aspetta resta ultimo, e uno che non si può più fare si salta', () => {
  const shop = newShop(), kinds = () => shop.list.map(({ job }) => job.kind), id = parcelAt(shop, 'wall-shelf-small'), station = idAt(shop, shop.checkout)
  const rice = { kind: 'restock', furniture: idAt(shop, RICE), shelves: [1] } as const, build = { kind: 'build', furniture: id } as const
  works(shop, rice)
  works(shop, { kind: 'serve', station })
  works(shop, build)
  works(shop, { kind: 'takeBack', furniture: idAt(shop, RICE), shelves: [1] })
  assert.deepEqual(kinds(), ['restock', 'build', 'takeBack', 'serve'])
  // chi c'è già non si aggiunge, e quello in corso non ricomincia
  assert.deepEqual(shop.apply({ do: 'owner.work', work: build }), { ok: false, why: { code: 'work.listed' } })
  assert.deepEqual([shop.apply({ do: 'owner.work', work: rice }).ok, shop.list.length], [true, 4])
  const [first, , third, last] = shop.list.map((one) => one.id)
  assert.deepEqual(shop.apply({ do: 'owner.sort', task: last, before: third }), { ok: false, why: { code: 'impossible' } })
  assert.deepEqual(shop.apply({ do: 'owner.sort', task: 99_999, before: null }), { ok: false, why: { code: 'gone' } })
  does(shop, { do: 'owner.sort', task: first, before: null })
  assert.deepEqual(kinds(), ['build', 'takeBack', 'restock', 'serve'])
  // il pacco si vende: il suo lavoro esce, e si passa al prossimo
  shop.dock.fill(null)
  does(shop, { do: 'furniture.sell', furniture: id, value: ask<ParcelPage>(shop, 'furniture', { of: id }).resale })
  assert.deepEqual(kinds(), ['takeBack', 'restock', 'serve'])
  const done = gestures(untilIdle(shop)).map(({ action, puts }) => (action === ACTION.stock ? 'rifornisce' : puts ? 'posa' : 'prende'))
  assert.equal(done[0], 'prende')
  assert.equal(done.at(-1), 'rifornisce')
  assert.deepEqual(kinds(), [])
})

test('TECNICA 11: in lista ne aspettano dieci, oltre a quello in corso', () => {
  const shop = newShop({ tasks: 11 }), { id } = shop.pieces.get(20)?.look ?? { id: 0 }
  assert.equal(shop.list.length, 11)
  assert.deepEqual(shop.apply({ do: 'owner.work', work: { kind: 'takeBack', furniture: id, shelves: [1] } }), { ok: false, why: { code: 'work.full' } })
})

test('TECNICA 11: chi ha già dato un lavoro lo vede tornare alla cassa solo se qualcuno aspetta, e intanto la merce non si muove da sola', () => {
  const shop = newShop(), before = shop.receipts
  shop.dock[0] = { product: 'flour', units: 12 }
  works(shop, { kind: 'store' })
  untilIdle(shop)
  // in fila non c'è nessuno: resta dov'è
  assert.equal(shop.line.length, 0)
  const { cell } = shop.person(0)
  run(shop, 1)
  assert.deepEqual(shop.person(0).cell, cell)
  const { changes, segments } = run(shop, 200)
  // chi è in fila lo dice una volta al minuto, e lo interrompe solo chi comincia a servirlo
  assert.ok(segments.filter(({ action, atOnce }) => action === ACTION.wait && atOnce).length <= shop.receipts + 1)
  assert.ok(shop.receipts > before + 10, `${shop.receipts} scontrini`)
  assert.ok(!segments.some(({ who }) => who === 255), 'il camion viene solo con un ordine')
  assert.ok(!changes.some((change) => change.is === 'shelf' && change.by === 0), 'nessuno rifornisce da solo')
})

const AT_A_SHELF: readonly number[] = [ACTION.take, ACTION.miss, ACTION.stock, ACTION.crate, ACTION.build]
/** I pezzi di ogni prodotto, dovunque siano, con quelli già venduti. */
function goodsOf(shop: FakeShop, sold: ReadonlyMap<string, number>): Map<string, number> {
  const all = new Map(sold), add = (product: string | null, units: number): void => { if (product && units) all.set(product, (all.get(product) ?? 0) + units) }
  for (const { look } of shop.pieces.values()) for (const { product, units } of look.shelves) if (product !== 'paper-bags') add(product, units)
  for (const crate of shop.dock) if (crate) add(crate.product, crate.units)
  for (const { goods } of shop.deliveries) for (const { product, units } of goods) add(product, units)
  for (const { goods } of shop.people.values()) for (const product of goods) add(product, 1)
  return new Map([...all].sort(([a], [b]) => (a < b ? -1 : 1)))
}

test('TECNICA 11: spostando, vendendo, assegnando e interrompendo di continuo non si perde e non si inventa un pezzo', () => {
  const shop = newShop(), sold = new Map<string, number>()
  let seed = 11, done = 0
  const roll = (sides: number): number => { seed = (seed * 48_271) % 2_147_483_647; return seed % sides }
  const inShop = () => [...shop.pieces.values()].filter(({ slot }) => !shop.isYard(slot))
  /** Una casella libera della sala, lontana dalle casse e dalla porta. */
  const freeCell = () => { const at = lot(3 + roll(5), 3 + roll(9)); return inShop().some(({ look }) => blockOf(look).includes(`${at.row} ${at.col}`)) ? null : at }
  const near = ({ fromX, fromZ }: Segment, look: FurnitureLook): boolean =>
    blockOf(look).some((cell) => { const [row, col] = cell.split(' ').map(Number); return Math.abs(Math.floor(fromX) + 1 - col) + Math.abs(Math.floor(fromZ) + 1 - row) === 1 })
  const products = ['spaghetti', 'penne', 'rice', 'flour', 'sugar', 'salt', 'fresh-milk', 'yogurt', 'butter', 'cream'] as const
  const expected = goodsOf(shop, sold)
  let moves = 0
  for (let turn = 0; turn < 260; turn++) {
    const all = inShop(), cell = freeCell(), { look, slot } = all[roll(all.length)], furniture = look.id, shelves = look.shelves.map((_, i) => i + 1), product = products[roll(products.length)]
    const commands: Command[] = [
      { do: 'owner.work', work: { kind: 'restock', furniture, shelves } }, { do: 'owner.work', work: { kind: 'takeBack', furniture, shelves } },
      { do: 'owner.work', work: { kind: 'restockProduct', product } }, { do: 'owner.work', work: { kind: 'store' } }, { do: 'owner.work', work: { kind: 'putBack' } },
      { do: 'shelf.assign', furniture, shelves: [1 + roll(Math.max(1, shelves.length))], product: roll(5) ? product : null },
      { do: 'furniture.sell', furniture, value: Math.round(({ 'wall-shelf-small': 4_500, 'fridge-double-door': 37_500, 'gondola-small': 10_500 } as Record<string, number>)[look.model] ?? 0) },
      { do: 'furniture.move', furniture, place: cell && look.model === 'wall-shelf-small' ? { ...cell, facing: roll(4) as Facing } : look.place }, { do: 'owner.stop' }, { do: 'owner.go', to: lot(11, 13) },
      { do: 'goods.order', lines: [{ product, crates: 1 }], cost: getGoods(product).crate * getGoods(product).cost + 200 },
    ]
    const command = commands[roll(commands.length)], reply = shop.apply(command)
    if (reply.ok) done++
    if (reply.ok && command.do === 'furniture.move' && command.place !== look.place) moves++
    if (reply.ok && command.do === 'goods.order') expected.set(product, (expected.get(product) ?? 0) + getGoods(product).crate)
    // gli scontrini tolgono dei pezzi a chi paga: si contano un attimo prima
    for (let step = 0; step < 10 + roll(60); step++) {
      const carried = [...shop.people.values()].map((person) => ({ person, goods: person.goods }))
      const receipts = shop.receipts
      shop.advance(shop.now + 100)
      const solid = new Set(inShop().filter((piece) => piece.look.state !== 'ghost').flatMap((piece) => blockOf(piece.look)))
      for (const segment of readSegments(shop.takeFrame())) {
        // si cammina intorno agli arredi come sono adesso, e ogni gesto si fa accanto al suo
        if (segment.action === ACTION.walk) assert.ok(!solid.has(`${Math.floor(segment.toZ) + 1} ${Math.floor(segment.toX) + 1}`), `${segment.who} cammina su un arredo`)
        if (AT_A_SHELF.includes(segment.action) && segment.furniture !== NONE) assert.ok(near(segment, shop.piece(segment.furniture).look), `${segment.who} fa il gesto ${segment.action} da lontano`)
      }
      if (shop.receipts > receipts) for (const { person, goods } of carried) if ((person.holds?.what === 'bag' || person.holds?.paid) && goods.length && !person.goods.length) for (const one of goods) sold.set(one, (sold.get(one) ?? 0) + 1)
    }
    assert.deepEqual(goodsOf(shop, sold), new Map([...expected].sort(([a], [b]) => (a < b ? -1 : 1))), `al giro ${turn}, dopo ${JSON.stringify(command)} su ${slot}`)
    // un ripiano non tiene più di quanto ci sta, e lo scarico un collo per posto
    for (const piece of inShop()) for (const { units, holds } of ask<FurniturePage>(shop, 'furniture', { of: piece.look.id }).shelves ?? []) assert.ok(units >= 0 && units <= Math.max(holds, 0), `${piece.look.model} ${piece.look.number}`)
    for (const crate of shop.dock) if (crate) assert.ok(crate.units > 0 && crate.units <= getGoods(crate.product).crate)
  }
  assert.ok(done > 120 && moves > 5 && shop.receipts > 20, `${done} comandi accettati, ${moves} arredi spostati, ${shop.receipts} scontrini`)
})
