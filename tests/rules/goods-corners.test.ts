// Gli angoli della merce, uno per uno, con i numeri fatti a mano: il camion che non si svuota, due consegne nello stesso minuto, il collo che
// entra a metà, il posto promesso, il ripiano che si riempie una volta sola, la strada che non c'è. Le mosse le fanno anche le regole e il
// quaderno, passo per passo (two-games.ts), e le pagine del tablet dicono gli stessi numeri (tablet-by-hand.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readPage } from '../../src/rules'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { OrderLine } from '../../src/shared/commands'
import type { CartPage } from '../../src/shared/pages/cart'
import type { DockPage } from '../../src/shared/pages/dock'
import type { FurniturePage } from '../../src/shared/pages/furniture'
import type { NoticesPage } from '../../src/shared/pages/notices'
import type { Reason } from '../../src/shared/reasons'
import type { Spot } from './by-hand'
import { checkTablet } from './tablet-by-hand'
import { TwoGames, type Load } from './two-games'

const put = (game: TwoGames, model: CatalogId, spot: Spot, ...load: Load): Id => {
  const id = game.stock(model, spot, load)
  assert.ok(id, `${model} non ci sta`)
  return id
}
/** Che cosa c'è allo scarico, posto per posto, e su un arredo, ripiano per ripiano. */
const dock = ({ book }: TwoGames): string => book.dock.map((spot) => (spot ? `${spot.units} ${spot.product}` : '-')).join(', ')
const inside = ({ book }: TwoGames, id: Id): string => book.get(id).shelves.map(({ product, units }) => (product === null ? '-' : `${units} ${product}`)).join(', ')
const aboard = ({ book }: TwoGames): string => book.deliveries.flatMap(({ here, goods }) => (here ? goods : [])).map(({ product, units }) => `${units} ${product}`).join(', ')
/** Il rimedio che si legge per il couscous finito e per le buste finite. */
const missing = ({ state }: TwoGames): string => (readPage(state, { page: 'notices' }) as NoticesPage).notices
  .flatMap(({ code, about, data }) => (code === 'product.missing' && about === 'couscous' ? [`couscous ${String(data.then)}`] : code === 'checkout.bags' ? [`buste ${String(data.then)}`] : []))
  .sort().reverse().join(', ')
const crates = (game: TwoGames, cart: readonly OrderLine[]): readonly number[] => { const page = readPage(game.state, { page: 'cart', cart }) as CartPage; return [page.stockroom, page.dock] }

test('ME-35, ME-40, ME-41, ME-46, ME-102: l’ordine ci stava, ma prima della consegna si svuota un modulo, e otto colli di riso aspettano sul camion', () => {
  const game = new TwoGames('camion pieno')
  // quattro posti dello scarico li prende il latte, che senza un modulo freddo lì resta
  game.order([{ product: 'fresh-milk', crates: 4 }])
  game.pass(120_000, () => 60_000)
  const rack = put(game, 'storage-rack-small', [16, 2, 2], { product: 'rice', units: 10 }, { product: 'rice', units: 0 })
  const wall = put(game, 'wall-shelf-large', [2, 4, 1], { product: 'rice', units: 0 })
  // penne: 120 pezzi. Il modulo vuoto ne prende 100 e il quinto posto dello scarico 20: quattro colli su cinque entrano interi. Riso: nel
  // modulo che ne ha già 10 ne entrano 90, nove colli, e il decimo prende l’ultimo posto dello scarico
  const cart = [{ product: 'penne', crates: 5 }, { product: 'rice', crates: 10 }]
  assert.deepEqual(crates(game, cart), [13, 2])
  // 5 × 12 € di penne, 10 × 20 € di riso, 1,50 € e quindici volte 0,50 €
  assert.equal(game.book.cost(cart), 6_000 + 20_000 + 150 + 750)
  assert.equal(game.order(cart), null)
  assert.deepEqual(game.order([{ product: 'rice', crates: 1 }]), { code: 'order.noRoom', crates: 1, fits: 0 })
  assert.deepEqual(game.order([{ product: 'yogurt', crates: 2 }, { product: 'rice', crates: 1 }]), { code: 'order.noRoom', crates: 3, fits: 0 })

  // intanto il riso va in sala, e il suo modulo si libera
  game.work({ kind: 'restock', furniture: wall, shelves: [1] })
  game.finish()
  assert.deepEqual([inside(game, rack), inside(game, wall)], ['-, -', '10 rice'])
  game.pass(game.book.deliveries[0].arrives - game.book.now, () => 10_000)
  // le penne occupano tutti e due i moduli, 100 e 20. Al riso restano due posti dello scarico, dieci pezzi l’uno
  assert.equal(inside(game, rack), '20 penne, 100 penne')
  assert.equal(dock(game), '24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 10 rice, 10 rice')
  assert.equal(aboard(game), '80 rice')
  assert.deepEqual((readPage(game.state, { page: 'dock' }) as DockPage).says, { code: 'dock.holding', crates: 8 })
  checkTablet(game, [{ product: 'sugar', crates: 1 }], { id: rack, shelves: [1] })
  // non c’è posto nemmeno per ciò che è già qui. Per il latte manca proprio lo scaffale, e si legge quello
  assert.deepEqual(game.work({ kind: 'store' }), { code: 'rack.needed', product: 'fresh-milk', keeps: 'cold' })
  game.reopen()

  // sette viaggi da un collo, e lo scaffale arriva a 80. Ogni volta che un posto si libera scende un altro collo: sul camion ne resta uno
  game.work({ kind: 'restock', furniture: wall, shelves: [1] })
  game.finish()
  assert.deepEqual([inside(game, wall), aboard(game)], ['80 rice', '10 rice'])
  assert.equal(dock(game), '24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 10 rice, 10 rice')
  game.reopen()

  // con un modulo freddo il latte entra: 80 bottiglie nel primo e 16 nel secondo. Al primo posto libero il camion si svuota
  assert.equal(game.buy('cold-storage-rack', [19, 2, 2]), null)
  game.pass(120_000, () => 60_000)
  const cold = game.book.pieces.at(-1)!.id
  game.work({ kind: 'build', furniture: cold })
  game.finish()
  assert.equal(game.work({ kind: 'store' }), null)
  game.finish()
  assert.deepEqual([inside(game, cold), aboard(game), dock(game)], ['80 fresh-milk, 16 fresh-milk', '', '10 rice, -, -, -, 10 rice, 10 rice'])
  assert.deepEqual(game.work({ kind: 'store' }), { code: 'takeBack.noRoom', units: 30 })
  game.end()
})

test('ME-35, SC-131, SQ-156: di ciò che è rimasto tutto sul camion l’avviso dice «fai posto», e appena scende dice «rifornisci»', () => {
  const game = new TwoGames('tutto a bordo')
  game.order([{ product: 'fresh-milk', crates: 3 }])
  game.pass(120_000, () => 60_000)
  put(game, 'storage-rack-small', [16, 2, 2], { product: 'rice', units: 10 }, { product: 'rice', units: 0 })
  const rice = put(game, 'wall-shelf-large', [2, 4, 1], { product: 'rice', units: 0 }), other = put(game, 'wall-shelf-small', [2, 8, 1], { product: 'couscous', units: 0 })
  put(game, 'checkout-compact', [9, 9, 1], { product: 'paper-bags', units: 0 })
  const says = (): string => { game.look(); checkTablet(game); return missing(game) }
  assert.equal(says(), 'couscous order, buste order')
  // 100 penne nel modulo vuoto e 20 allo scarico; 90 di riso nell’altro; couscous e buste negli ultimi due posti
  const cart = [{ product: 'penne', crates: 5 }, { product: 'rice', crates: 9 }, { product: 'couscous', crates: 1 }, { product: 'paper-bags', crates: 1 }]
  assert.deepEqual(crates(game, cart), [13, 3])
  assert.equal(game.order(cart), null)
  assert.equal(says(), 'couscous arrives, buste arrives')
  game.work({ kind: 'restock', furniture: rice, shelves: [1] })
  game.finish()
  game.pass(game.book.deliveries[0].arrives - game.book.now, () => 10_000)
  // il riso, senza più un modulo suo, prende i tre posti dello scarico: 60 pacchi restano a bordo, e dietro di loro il couscous. Le buste no: in
  // negozio non ce n'è altre, e hanno il loro posto (ME-35)
  assert.equal(dock(game), '24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 10 rice, 10 rice, 10 rice, 100 paper-bags')
  assert.equal(aboard(game), '60 rice, 12 couscous')
  assert.equal(says(), 'couscous aboard, buste restock')
  // l'avviso conta solo questi sedici (SC-131): i cinque colli di penne nei due moduli, tre di riso e le buste allo scarico, gli altri sette a bordo.
  // I tre di latte erano lì da prima
  assert.deepEqual([...game.book.arrived.values()].at(-1), { crates: 16, stockroom: 5, dock: 4 })
  // il riso va in sala un collo alla volta. Lo scaffale ne tiene 80 e ne ha 10: sette viaggi, e scendono gli ultimi sei colli e il couscous
  game.work({ kind: 'restock', furniture: rice, shelves: [1] })
  game.finish()
  assert.deepEqual([dock(game), aboard(game)], ['24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 12 couscous, 10 rice, 10 rice, 100 paper-bags', ''])
  assert.equal(says(), 'couscous restock, buste restock')
  game.work({ kind: 'restock', furniture: other, shelves: [1] })
  assert.equal(says(), 'couscous coming, buste restock')
  game.finish()
  // le buste restano dove sono: il posto del couscous è libero per altra merce
  assert.deepEqual([dock(game), aboard(game)], ['24 fresh-milk, 24 fresh-milk, 24 fresh-milk, -, 10 rice, 10 rice, 100 paper-bags', ''])
  assert.equal(says(), 'buste restock')
  game.end()
})

test('ME-36: di due consegne nello stesso minuto entra prima quella dell’ordine più vecchio, anche se fra i due ordini passa un attimo', () => {
  for (const [first, second, module, spot] of [['penne', 'rice', '24 penne', '10 rice'], ['rice', 'penne', '10 rice', '24 penne']] as const) {
    const game = new TwoGames(`prima ${first}`), rack = put(game, 'storage-rack-small', [16, 2, 2], { product: 'sugar', units: 100 }, { product: 'rice', units: 0 })
    game.order([{ product: first, crates: 1 }])
    game.pass(300)
    game.order([{ product: second, crates: 1 }])
    // tutti e due al minuto intero di due ore dopo (ME-26)
    assert.deepEqual(game.book.deliveries.map(({ arrives }) => arrives), [540_000, 540_000])
    game.pass(120_000 - 300, () => 30_000)
    assert.deepEqual([inside(game, rack), dock(game)], [`100 sugar, ${module}`, `${spot}, -, -, -, -, -`])
    game.end()
  }
})

test('ME-33, ME-102: un modulo assegnato non si libera, se ciò che arriva prima lo prenderebbe a ciò che arriva dopo', () => {
  const game = new TwoGames('modulo che serve')
  // quattro posti dello scarico li prende il latte, che senza un modulo freddo lì resta
  game.order([{ product: 'fresh-milk', crates: 4 }])
  game.pass(120_000, () => 60_000)
  const rack = put(game, 'storage-rack-small', [16, 2, 2])
  const free = (): Reason | null => (readPage(game.state, { page: 'furniture', of: rack }) as FurniturePage).shelves[1].can.free
  assert.equal(game.label(rack, [2], 'rice'), null)
  // 120 penne: 100 nel modulo libero e 20 al quinto posto dello scarico. Da solo quest’ordine lascia liberare il modulo del riso
  assert.equal(game.order([{ product: 'penne', crates: 5 }]), null)
  assert.equal(free(), null)
  game.pass(30_000, () => 10_000)
  // 30 pezzi di riso nel loro modulo. Liberandolo ci andrebbero le ultime 20 penne, che arrivano prima, e allo scarico c’è posto per 20 soli
  assert.equal(game.order([{ product: 'rice', crates: 3 }]), null)
  const [penne, rice] = game.book.deliveries, why = { code: 'shelf.neededAt', at: rice.arrives } as const
  assert.ok(penne.arrives < rice.arrives, 'prima le penne')
  assert.deepEqual([free(), game.label(rack, [2], null)], [why, why])
  checkTablet(game, [], { id: rack, shelves: [2] })
  // arrivate tutte e due, si libera
  game.pass(rice.arrives - game.book.now, () => 10_000)
  assert.deepEqual([inside(game, rack), free(), game.label(rack, [2], null)], ['100 penne, 30 rice', null, null])
})

test('ME-08, ME-20, ME-21: il latte resta allo scarico dieci giorni senza perdere niente, e poi sta nello stesso ripiano di quello di oggi', () => {
  const game = new TwoGames('dieci giorni')
  game.order([{ product: 'fresh-milk', crates: 1 }])
  game.pass(10 * 1_440_000, () => 360_000)
  assert.equal(dock(game), '24 fresh-milk, -, -, -, -, -')
  const fridge = put(game, 'fridge-single-door', [2, 4, 1], ...Array.from({ length: 5 }, () => ({ product: 'fresh-milk', units: 0 })))
  assert.equal(game.order([{ product: 'fresh-milk', crates: 1 }]), null)
  game.pass(120_000, () => 60_000)
  checkTablet(game, [{ product: 'fresh-milk', crates: 1 }], { id: fridge, shelves: [1] })
  // cinque ripiani da 8 bottiglie: le 24 di dieci giorni fa riempiono i primi tre, poi 16 di quelle di oggi. Le altre 8 restano al loro posto
  game.work({ kind: 'restock', furniture: fridge, shelves: [1, 2, 3, 4, 5] })
  game.finish()
  assert.deepEqual([inside(game, fridge), dock(game)], ['8 fresh-milk, 8 fresh-milk, 8 fresh-milk, 8 fresh-milk, 8 fresh-milk', '-, 8 fresh-milk, -, -, -, -'])
  game.end()
})

test('ME-26, SO-34, SC-131: di due consegne a cavallo della mezzanotte ognuna è del suo giorno, e il trasporto è di quando si paga', () => {
  const game = new TwoGames('mezzanotte'), until = (minutes: number): void => { game.pass(minutes * 1_000 - game.book.now, () => 60_000) }
  put(game, 'storage-rack-small', [16, 2, 2])
  until(21 * 60 + 59)
  game.order([{ product: 'rice', crates: 2 }])
  until(22 * 60)
  game.order([{ product: 'sugar', crates: 7 }, { product: 'fresh-milk', crates: 5 }])
  until(24 * 60)
  game.look()
  checkTablet(game, [{ product: 'rice', crates: 1 }])
  const { notices } = readPage(game.state, { page: 'notices' }) as NoticesPage
  assert.deepEqual(notices.filter(({ code }) => code !== 'product.missing').map(({ code, since, data }) => [code, since / 60_000, data]), [
    // alle 24:00 in punto arrivano 84 pacchi di zucchero, che entrano nel modulo libero, e cinque colli di latte, che vanno allo scarico
    ['delivery.arrived', 24, { crates: 12, stockroom: 7, dock: 5 }],
    // il primo giorno si sono pagati uno scaffale da 260 € e due ordini: venti pacchi di riso a 2 €, 84 di zucchero a 0,70 € e 120 di
    // latte a 0,60 €, che fanno 170,80 €, e due trasporti, 1,50 € e due volte 0,50 €, 1,50 € e dodici volte 0,50 €
    ['day.closed', 24, { day: 1, money: -(26_000 + 17_080 + 250 + 750) }],
    ['delivery.arrived', 1_439 / 60, { crates: 2, stockroom: 2, dock: 0 }],
  ])
  game.end()
})

test('ME-41, ME-42, ME-56, ME-58: un collo che entra a metà conta allo scarico, e si riunisce in mano al proprietario', () => {
  const game = new TwoGames('un collo a metà')
  const rack = put(game, 'storage-rack-small', [16, 2, 2], { product: 'spaghetti', units: 95 }, { product: 'sugar', units: 100 }), wall = put(game, 'wall-shelf-small', [2, 4, 1], { product: 'spaghetti', units: 0 })
  assert.deepEqual(crates(game, [{ product: 'spaghetti', crates: 1 }]), [0, 1])
  game.order([{ product: 'spaghetti', crates: 1 }])
  game.pass(120_000, () => 60_000)
  assert.deepEqual([inside(game, rack), dock(game)], ['100 spaghetti, 100 sugar', '15 spaghetti, -, -, -, -, -'])
  // un altro collo starebbe in due posti dello scarico, 5 pezzi e 15; due in tre posti. Ma sono sempre un collo, e due
  assert.deepEqual([crates(game, [{ product: 'spaghetti', crates: 1 }]), crates(game, [{ product: 'spaghetti', crates: 2 }])], [[0, 1], [0, 2]])
  assert.deepEqual(game.work({ kind: 'store' }), { code: 'takeBack.noRoom', units: 15 })
  // un viaggio da un collo: i 15 dello scarico e 5 dal modulo; poi i 10 che mancano
  game.work({ kind: 'restock', furniture: wall, shelves: [1] })
  assert.deepEqual(game.book.trips[0], { product: 'spaghetti', take: [{ where: 'd0', units: 15 }, { where: `${rack}.1`, units: 5 }], put: [{ where: `${wall}.1`, units: 20 }] })
  game.finish()
  assert.deepEqual([inside(game, wall), inside(game, rack), dock(game)], ['30 spaghetti', '85 spaghetti, 100 sugar', '-, -, -, -, -, -'])
  // un modulo dato a un altro prodotto tiene la sua merce vecchia, e non prende quella nuova finché non è vuoto (ME-42)
  game.label(rack, [1], 'rice')
  assert.deepEqual(crates(game, [{ product: 'rice', crates: 1 }, { product: 'spaghetti', crates: 1 }]), [0, 2])
  game.end()
})

test('ME-06, ME-07, ME-51, ME-102: l’ultimo posto dello scarico, promesso a chi sta portando della merce, non è più di nessun altro', () => {
  const game = new TwoGames('l’ultimo posto')
  game.order([{ product: 'fresh-milk', crates: 5 }])
  game.pass(120_000, () => 60_000)
  // tutti e due non ci starebbero: 10 pacchi di riso e 5, in un posto che ne tiene 10
  const full = put(game, 'wall-shelf-small', [2, 4, 1], { product: 'rice', units: 10 })
  // con un posto libero solo il secondo scaffale si può vendere, finché nessuno ci sta portando niente
  const other = put(game, 'wall-shelf-small', [2, 8, 1], { product: 'rice', units: 5 })
  assert.equal(game.book.whyNotSell(other), null)
  game.work({ kind: 'takeBack', furniture: full, shelves: [1] })
  assert.deepEqual(game.sell(other), { code: 'sell.noRoom', units: 5 })
  // e nemmeno mentre li ha in mano: il posto dello scaffale da cui li ha presi è suo, quello allo scarico pure
  while (game.book.hands.length === 0) game.pass(1_000)
  assert.deepEqual(game.sell(other), { code: 'sell.noRoom', units: 5 })
  // vendere quello da cui li ha presi si può: per quei dieci di posti ne serve uno, e ce l’hanno già
  assert.equal(game.sell(full), null)
  game.finish()
  assert.deepEqual([dock(game), inside(game, other)], ['24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 10 rice', '5 rice'])
  // in questo negozio di scaffali nel retro non ce n’è nemmeno uno
  assert.deepEqual(game.work({ kind: 'takeBack', furniture: other, shelves: [1] }), { code: 'rack.needed', product: 'rice', keeps: 'normal' })
  game.end()
})

test('ME-51: di ciò che si riporta indietro va via solo quello che trova posto, il resto rimane sul ripiano', () => {
  const game = new TwoGames('non ci sta tutto')
  game.order([{ product: 'fresh-milk', crates: 5 }])
  game.pass(120_000, () => 60_000)
  put(game, 'storage-rack-small', [16, 2, 2], { product: 'sugar', units: 100 }, { product: 'sugar', units: 100 })
  const wall = put(game, 'wall-shelf-small', [2, 4, 1], { product: 'rice', units: 25 })
  assert.equal(game.work({ kind: 'takeBack', furniture: wall, shelves: [1] }), null)
  game.finish()
  assert.deepEqual([inside(game, wall), dock(game).split(', ')[5]], ['15 rice', '10 rice'])
  assert.deepEqual(game.work({ kind: 'takeBack', furniture: wall, shelves: [1] }), { code: 'takeBack.noRoom', units: 15 })
  game.end()
})

test('ME-50, ME-51, ME-65: la merce vecchia che ha già in mano conta insieme a quella rimasta sul ripiano', () => {
  const game = new TwoGames('le mani piene di merce vecchia')
  game.order([{ product: 'fresh-milk', crates: 4 }, { product: 'rice', crates: 1 }])
  game.pass(120_000, () => 60_000)
  put(game, 'storage-rack-small', [16, 2, 2], { product: 'sugar', units: 100 }, { product: 'sugar', units: 100 })
  const wall = put(game, 'wall-shelf-small', [2, 4, 1], { product: 'spaghetti', units: 30 }), fill = { kind: 'restock', furniture: wall, shelves: [1] } as const
  game.label(wall, [1], 'rice')
  // allo scarico resta un posto solo, da 20 spaghetti: dei 30 vecchi dieci non trovano posto, e il riso non si può portare
  assert.deepEqual(game.work(fill), { code: 'takeBack.noRoom', units: 10 })
  assert.equal(game.work({ kind: 'takeBack', furniture: wall, shelves: [1] }), null)
  while (game.book.hands.length === 0) game.pass(1_000)
  assert.deepEqual([inside(game, wall), game.book.hands.map(({ units }) => units)], ['10 spaghetti', [20]])
  // con 20 già in mano il conto è lo stesso, e lui continua il lavoro di prima
  assert.deepEqual(game.work(fill), { code: 'takeBack.noRoom', units: 10 })
  game.finish()
  assert.deepEqual([inside(game, wall), dock(game)], ['10 spaghetti', '24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 24 fresh-milk, 10 rice, 20 spaghetti'])
  // un cliente compra gli ultimi dieci: adesso il ripiano è vuoto, e il riso ci va
  game.customer(wall, 1, 10)
  assert.equal(game.work(fill), null)
  game.finish()
  assert.equal(inside(game, wall), '10 rice')
  game.end()
})

test('ME-07, ME-65: i pezzi presi da due posti tornano ognuno nel suo, anche se si comincia dal secondo', () => {
  const game = new TwoGames('due posti')
  const rack = put(game, 'storage-rack-small', [16, 2, 2], { product: 'spaghetti', units: 95 }, { product: 'sugar', units: 100 }), wall = put(game, 'wall-shelf-small', [2, 4, 1], { product: 'spaghetti', units: 0 })
  game.order([{ product: 'spaghetti', crates: 1 }])
  game.pass(120_000, () => 60_000)
  // 5 pezzi del collo sono entrati nel modulo, che adesso è pieno, e 15 sono allo scarico. Prende quelli, e poi 5 dal modulo
  game.work({ kind: 'restock', furniture: wall, shelves: [1] })
  while (game.book.hands.length < 2) game.pass(500, () => 100)
  const homes = (): string => game.book.hands.map(({ units, home }) => `${units} da ${home}`).join(', ')
  assert.equal(homes(), `15 da d0, 5 da ${rack}.1`)
  // è davanti al modulo: rimette lì i suoi 5, e gli altri 15 sono ancora quelli dello scarico
  game.work({ kind: 'putBack' })
  while (game.book.hands.length === 2) game.pass(500, () => 100)
  assert.equal(homes(), '15 da d0')
  game.finish()
  assert.deepEqual([inside(game, rack), dock(game)], ['100 spaghetti, 100 sugar', '15 spaghetti, -, -, -, -, -'])
  game.end()
})

test('ME-54: in un ordine ogni ripiano si riempie una volta sola; quello che si sta riempiendo si ricontrolla, quello finito no', () => {
  const game = new TwoGames('una volta sola')
  put(game, 'storage-rack-small', [16, 2, 2], { product: 'rice', units: 100 }, { product: 'sugar', units: 100 })
  const gondola = put(game, 'gondola-small', [6, 5, 0], { product: 'rice', units: 0 }, { product: 'sugar', units: 6 }), shelf = (number: number): number => game.book.get(gondola).shelves[number - 1].units
  const until = (isSo: () => boolean): void => { while (!isSo()) { assert.ok(game.book.job, 'ha già finito'); game.pass(1_000) } }
  game.work({ kind: 'restock', furniture: gondola, shelves: [1, 2] })
  // il riso è il più vuoto: dieci per volta fino a 35. Dopo il primo viaggio un cliente ne prende 5, e quelli li riporta
  until(() => shelf(1) === 10)
  game.customer(gondola, 1, 5)
  until(() => shelf(1) === 35)
  // arrivato in cima è finito: ne comprano 20, e non ci torna. Lo zucchero intanto va da 6 a 35: 12, 12 e 5
  game.customer(gondola, 1, 20)
  until(() => shelf(2) === 30)
  game.customer(gondola, 2, 4)
  game.finish()
  assert.deepEqual([shelf(1), shelf(2)], [15, 35])
  // dal modulo sono usciti 40 pacchi di riso e 33 di zucchero
  assert.deepEqual(game.book.pieces[0].shelves.map(({ units }) => units), [60, 67])
  // un ordine nuovo ricomincia da ciò che manca adesso
  assert.equal(game.work({ kind: 'restock', furniture: gondola, shelves: [1, 2] }), null)
  assert.deepEqual(game.book.job?.list, [`${gondola}.1`])
  game.finish()
  assert.deepEqual([shelf(1), shelf(2)], [35, 35])
  assert.deepEqual(game.work({ kind: 'restock', furniture: gondola, shelves: [1, 2] }), { code: 'restock.full' })
  game.end()
})

test('ME-54: un ripiano già pieno quando si dà l’ordine non ne fa parte, anche se intanto si svuota; e nemmeno uno assegnato dopo', () => {
  const game = new TwoGames('uno già pieno')
  put(game, 'storage-rack-small', [16, 2, 2], { product: 'rice', units: 100 }, { product: 'sugar', units: 0 })
  const full = put(game, 'wall-shelf-small', [2, 4, 1], { product: 'rice', units: 30 }), some = put(game, 'wall-shelf-small', [2, 8, 1], { product: 'rice', units: 12 }), late = put(game, 'wall-shelf-small', [6, 2, 2], { product: 'sugar', units: 0 })
  game.work({ kind: 'restockProduct', product: 'rice' })
  assert.deepEqual(game.book.job?.list, [`${some}.1`])
  game.customer(full, 1, 30)
  game.label(late, [1], 'rice')
  game.finish()
  assert.deepEqual([full, some, late].map((id) => inside(game, id)), ['-', '30 rice', '-'])
  game.end()
})

test('PA-38, ME-102: nell’angolo chiuso non si arriva: si legge il motivo, e chi stava lavorando continua', () => {
  const game = new TwoGames('un angolo chiuso')
  // i sei scaffali di CO-E14: dietro restano nove caselle
  for (const spot of [[2, 8, 0], [3, 8, 0], [4, 8, 0], [5, 9, 1], [5, 10, 1], [5, 11, 1]] as const) put(game, 'wall-shelf-small', spot, { product: 'rice', units: 0 })
  assert.deepEqual(game.go([3, 10]), { code: 'walk.noWay' })
  game.order([{ product: 'rice', crates: 1 }])
  game.pass(120_000, () => 60_000)
  game.work({ kind: 'restockProduct', product: 'rice' })
  while (game.book.hands.length === 0) game.pass(1_000)
  assert.deepEqual(game.go([2, 11]), { code: 'walk.noWay' })
  assert.equal(game.book.job?.work.kind, 'restockProduct')
  game.finish()
  assert.equal(game.book.pieces.reduce((all, { shelves }) => all + shelves[0].units, 0), 10)
  // un clic sullo scaffale manda alla casella libera più vicina (SC-38): fra quella davanti e quella chiusa dietro, a quella dove si arriva
  assert.equal(game.go([3, 8]), null)
  game.pass(20_000)
  assert.deepEqual(game.book.owner, [3, 7])
  game.end()
})

test('PA-32, PA-116: un lavoro dato mentre cammina riparte come da fermo: com’era girato non conta', () => {
  const game = new TwoGames('cambia strada'), wall = put(game, 'wall-shelf-small', [2, 4, 1], { product: 'rice', units: 10 })
  game.go([12, 9])
  game.pass(20_000)
  game.go([5, 9])
  game.pass(1_000)
  assert.deepEqual(game.book.owner, [9, 9])
  // davanti allo scaffale, in (3, 4), si arriva in 11 passi e una curva sia andando prima a nord sia prima a ovest: vince il nord
  game.work({ kind: 'takeBack', furniture: wall, shelves: [1] })
  game.pass(2_000)
  assert.deepEqual(game.book.owner, [9, 4])
  game.finish()
  assert.equal(dock(game), '10 rice, -, -, -, -, -')
  game.end()
})

test('CO-80, ME-102, SC-07: ciò che non c’è più, non è ancora montato o ha cambiato prezzo dà il suo motivo, e non cambia niente', () => {
  const game = new TwoGames('cose che non ci sono'), before = game.book.balance
  assert.equal(game.buy('wall-shelf-small', [2, 4, 1]), null)
  const ghost = game.book.pieces[0].id, named = { id: ghost, model: 'wall-shelf-small', number: 1 }
  assert.deepEqual(game.label(ghost, [1], 'rice'), { code: 'notReady', furniture: named })
  assert.deepEqual(game.work({ kind: 'restock', furniture: ghost, shelves: [1] }), { code: 'notReady', furniture: named })
  assert.deepEqual(game.work({ kind: 'takeBack', furniture: ghost, shelves: [1] }), { code: 'notReady', furniture: named })
  assert.deepEqual(game.sell(ghost), { code: 'sell.onTheWay' })
  game.pass(60_000, () => 20_000)
  assert.equal(game.sell(ghost), null)
  for (const work of [{ kind: 'restock', furniture: ghost, shelves: [1] }, { kind: 'takeBack', furniture: ghost, shelves: [1] }, { kind: 'build', furniture: ghost }] as const) assert.deepEqual(game.work(work), { code: 'gone' })
  // 22,00 € letti, 22,00 € pagati; con un centesimo di differenza non parte
  assert.deepEqual(game.order([{ product: 'rice', crates: 1 }], 2_199), { code: 'cost.changed', now: 2_200 })
  assert.deepEqual(game.order([]), { code: 'impossible' })
  assert.deepEqual([game.work({ kind: 'store' }), game.work({ kind: 'putBack' })], [{ code: 'store.nothing' }, { code: 'putBack.nothing' }])
  assert.equal(game.book.balance, before - 15_000 + 4_500)
  game.end()
})

test('SO-14, ME-102: con pochi soldi si legge quanto manca, al centesimo; prima però se non c’è posto', () => {
  const game = new TwoGames('pochi soldi', 1, 0)
  // con 1.500 €: ventitré colli di riso non ci stanno, sei costano 120 € e il trasporto 4,50 €
  assert.equal(game.order([{ product: 'rice', crates: 6 }]), null)
  assert.equal(game.book.balance, 150_000 - 12_000 - 450)
  assert.deepEqual(game.order([{ product: 'rice', crates: 23 }]), { code: 'order.noRoom', crates: 23, fits: 0 })
  for (const spot of [[15, 2, 2], [16, 2, 2], [17, 2, 2], [18, 2, 2], [16, 5, 3]] as const) game.buy('storage-rack-small', spot)
  assert.equal(game.book.balance, 137_550 - 5 * 26_000)
  game.pass(60_000, () => 60_000)
  for (const { id } of [...game.book.pieces]) { game.work({ kind: 'build', furniture: id }); game.finish() }
  // quattro colli: 80 € e 3,50 €. In cassa ci sono 75,50 €, ne mancano 8
  assert.deepEqual(game.order([{ product: 'rice', crates: 4 }]), { code: 'money.short', missing: 800 })
  checkTablet(game, [{ product: 'rice', crates: 4 }])
  // tre: 60 € e 3 €. Restano 12,50 €
  assert.equal(game.order([{ product: 'rice', crates: 3 }]), null)
  assert.equal(game.book.balance, 1_250)
  game.end()
})
