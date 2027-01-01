// Gli avvisi (docs/tecnica/regole.md, 10): quando nascono, cambiano, si chiudono e si riaprono; dove portano; le icone, che vanno con loro.
// Che cosa se ne vede sul tablet lo prova tests/ui/notices.game.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, fingerprint, pack, readPage, takeFrame, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { billOf } from '../../src/rules/goods/order'
import { moveUnits, type Where } from '../../src/rules/goods/move'
import { closeNow, openNow } from '../../src/rules/hours/opening'
import { watch } from '../../src/rules/notices/watch'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import { isYard } from '../../src/rules/plan/kinds'
import { getById } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, lot, type CatalogId, type Id } from '../../src/shared/basics'
import type { Change } from '../../src/shared/frame'
import type { Notice } from '../../src/shared/notices'
import type { BarPage } from '../../src/shared/pages/bar'
import type { NoticesPage } from '../../src/shared/pages/notices'
import { sayNotice } from '../../src/text'
import { assign, doNow, restock, work } from './errands'
import { E, S, put } from './placing'
import { at, go, must, newShop, order, pass, sound } from './shop'
import { onTheWay, openedBefore, soldBefore, toDock, toHand, toShelf } from './stock'
import { Viewer } from './viewer'

const HOUR = 3_600_000 / 60, DAY = 24 * HOUR
const open = (state: State) => (readPage(state, { page: 'notices' }) as NoticesPage).notices
const week = (state: State) => (readPage(state, { page: 'notices', show: 'week' }) as NoticesPage).notices
const bell = (state: State) => (readPage(state, { page: 'bar' }) as BarPage).bell
const codes = (notices: readonly Notice[]) => notices.map(({ code }) => code)
/** Quelli di un genere, dal più recente; se serve, solo di una cosa. */
const all = (state: State, code: Notice['code'], about?: Notice['about']) => week(state).filter((one) => one.code === code && (about === undefined || one.about === about))
/** L'ultimo di un genere, che deve esserci. */
function last(state: State, code: Notice['code'], about?: Notice['about']): Notice {
  const [first] = all(state, code, about)
  assert.ok(first, `non c'è nessun avviso ${code} di ${about}`)
  return first
}
const about = ({ data, goTo }: Notice): unknown => [data, goTo]
const read = (state: State, ...notices: readonly Notice[]): void => { must(state, { do: 'notice.read', notices: notices.map(({ id }) => id) }) }
const shelf = (state: State, furniture: Id, number = 1) => getById(state.furniture, furniture, 'l’arredo').shelves[number - 1]
const label = (state: State, furniture: Id, product: CatalogId, number = 1): void => { shelf(state, furniture, number).label = product }
const hand = (state: State): Where => ({ at: 'carried', person: ownerOf(state).id })
const onShelf = (furniture: Id, number = 1): Where => ({ at: 'onShelf', furniture, shelf: number })
const move = (state: State, product: CatalogId, units: number, from: Where, to: Where): void => moveUnits(state, { product, units, from, to })
const buyGoods = (state: State, ...goods: readonly (readonly [product: CatalogId, crates: number])[]): number => {
  const lines = goods.map(([product, crates]) => ({ product, crates }))
  return must(state, { do: 'goods.order', lines, cost: billOf(lines).total })
}
/** Uno scaffale con un cartellino, e più niente sopra. */
function emptyShelf(state: State, product: CatalogId, col = 4): Id {
  soldBefore(state, product)
  const furniture = put(state, ['wall-shelf-small', col, 2, S])
  label(state, furniture, product)
  return furniture
}

test('SC-131 e SC-125: un prodotto finito è un avviso solo, e dice sempre il rimedio di adesso: ordina, arriva alle, rifornisci', () => {
  const state = newShop(), furniture = emptyShelf(state, 'rice')
  pass(state, 1)
  const { id, ...first } = last(state, 'product.missing')
  assert.deepEqual(first, {
    code: 'product.missing', level: 'warning', about: 'rice', data: { then: 'order' }, since: 421_000, until: null, read: false, goTo: { page: { page: 'product', of: 'rice' } },
  })
  // un ordine cambia la frase subito, anche se il tempo è fermo
  buyGoods(state, ['rice', 1])
  assert.deepEqual(about(last(state, 'product.missing')), [{ then: 'arrives', at: 421_000 + 2 * HOUR }, { furniture }])
  advance(state, 421_000 + 2 * HOUR)
  assert.deepEqual(about(last(state, 'product.missing')), [{ then: 'restock' }, { furniture }])
  // in mano a chi è stato interrotto è ancora da rifornire (ME-65)
  move(state, 'rice', 10, { at: 'atDock', crate: 0 }, hand(state))
  pass(state, 1)
  assert.deepEqual(last(state, 'product.missing').data, { then: 'restock' })
  move(state, 'rice', 10, hand(state), onShelf(furniture))
  pass(state, 1)
  // finito: è sparito da quelli da sistemare, ed è uno solo, sempre lo stesso
  assert.deepEqual(open(state).filter(({ code }) => code === 'product.missing'), [])
  assert.deepEqual(all(state, 'product.missing').map((one) => [one.id, one.since, one.until]), [[id, 421_000, state.now]])
})

test('SC-57 e SC-131: se la merce la sta già portando il proprietario si legge quello, per le buste solo sulla cassa dove va; fermandolo torna «rifornisci»', () => {
  const state = newShop(), rice = emptyShelf(state, 'rice'), one = put(state, ['checkout-compact', 9, 9, E]), two = put(state, ['checkout-compact', 5, 9, E])
  /** Il rimedio di ogni avviso, in ordine: le due casse e il riso. */
  const remedies = (): unknown => [one, two, 'rice'].map((which) => { const notice = open(state).find((candidate) => candidate.about === which); return notice && [notice.data.then, notice.goTo.furniture] })
  toDock(state, 0, 'paper-bags', 100)
  toDock(state, 1, 'rice', 10)
  must(state, restock(two, 1))
  assert.deepEqual(remedies(), [['restock', one], ['coming', two], ['restock', rice]])
  // uno che aspetta non porta ancora niente (PA-129): conta quello in corso
  must(state, restock(rice, 1))
  assert.deepEqual(remedies(), [['restock', one], ['coming', two], ['restock', rice]])
  doNow(state)
  assert.deepEqual(remedies(), [['restock', one], ['restock', two], ['coming', rice]])
  // con il riso in mano va a prendere anche le buste dell'altro lavoro (ME-58): adesso sta portando tutti e due, e quando si ferma nessuno
  while (ownerOf(state).goods.length === 0) advance(state, state.now + 100)
  pass(state, 1)
  assert.deepEqual(remedies(), [['restock', one], ['coming', two], ['coming', rice]])
  must(state, { do: 'owner.stop' })
  assert.deepEqual(remedies(), [['restock', one], ['restock', two], ['restock', rice]])
  must(state, { do: 'owner.work', work: { kind: 'restockProduct', product: 'rice' } })
  assert.deepEqual(remedies(), [['restock', one], ['restock', two], ['coming', rice]])
  while (state.tasks.length > 0) advance(state, state.now + 100)
  pass(state, 1)
  assert.deepEqual([remedies(), last(state, 'product.missing').until !== null], [[['restock', one], ['restock', two], undefined], true])
})

test('ME-35 e SC-131: ciò che è arrivato ma aspetta sul camion non ha più un’ora: si legge di fare posto, e il clic porta allo scarico', () => {
  const state = newShop(), rice = emptyShelf(state, 'rice'), checkout = put(state, ['checkout-compact', 9, 9, E]), others = [emptyShelf(state, 'penne', 6), emptyShelf(state, 'penne', 8)]
  const dock = { cell: lot(18, 9), page: { page: 'dock' } }, says = (which: Notice['about']): unknown => { const { data, goTo } = open(state).find((one) => one.about === which)!; return [data.then, data.at, goTo] }
  // le ultime buste scenderebbero lo stesso: qui un'altra cassa ne ha ancora (ME-35)
  toShelf(state, put(state, ['checkout-compact', 9, 5, E]), 1, 'paper-bags', 100)
  for (let crate = 0; crate < 6; crate++) toDock(state, crate, 'penne', 24)
  const { arrives } = onTheWay(state, 30, [['rice', 10], ['paper-bags', 100]]), later = onTheWay(state, 90, [['rice', 10], ['paper-bags', 100]])
  pass(state, 1)
  assert.deepEqual([says('rice'), says(checkout)], [['arrives', arrives, { furniture: rice }], ['arrives', arrives, { furniture: checkout }]])
  advance(state, arrives)
  // un'altra consegna è in viaggio, ma viene dopo: prima c'è da scaricare questa
  assert.deepEqual([says('rice'), says(checkout)], [['aboard', undefined, dock], ['aboard', undefined, dock]])
  others.forEach((furniture, crate) => { move(state, 'penne', 24, { at: 'atDock', crate }, hand(state)); move(state, 'penne', 24, hand(state), onShelf(furniture)) })
  must(state, go(8, 8))
  assert.deepEqual([says('rice'), says(checkout)], [['restock', undefined, { furniture: rice }], ['restock', undefined, { furniture: checkout }]])
  assert.ok(later.arrives > state.now)
})

test('SQ-156 e SC-131: se un prodotto ha due ripiani conta tutta la sala: finché su uno ce n’è, niente avviso', () => {
  const state = newShop(), empty = emptyShelf(state, 'rice'), full = put(state, ['wall-shelf-small', 6, 2, S])
  toShelf(state, full, 1, 'rice', 5)
  pass(state, 1)
  assert.deepEqual(open(state), [])
  move(state, 'rice', 5, onShelf(full), hand(state))
  pass(state, 1)
  assert.deepEqual(open(state).filter(({ code }) => code === 'product.missing').map(({ goTo }) => goTo), [{ furniture: empty }], 'porta al primo dei suoi')
  // con un cartellino nuovo e ancora la merce di prima, manca quella nuova (ME-50)
  soldBefore(state, 'salt')
  label(state, full, 'salt')
  move(state, 'rice', 5, hand(state), onShelf(empty))
  pass(state, 1)
  assert.deepEqual(open(state).filter(({ code }) => code === 'product.missing').map((one) => one.about), ['salt'])
})

test('SC-125: se un problema torna entro un’ora si riapre lo stesso avviso, dopo ne nasce un altro', () => {
  const state = newShop(), furniture = emptyShelf(state, 'rice')
  toHand(state, 'rice', 10)
  pass(state, 1)
  const first = last(state, 'product.missing')
  read(state, first)
  const fill = (): void => { move(state, 'rice', 10, hand(state), onShelf(furniture)); pass(state, 1) }, empty = (): void => { move(state, 'rice', 10, onShelf(furniture), hand(state)); pass(state, 1) }
  fill()
  const until = state.now
  assert.equal(last(state, 'product.missing').until, until)
  // un'ora esatta dopo
  pass(state, 59)
  empty()
  assert.equal(state.now, until + HOUR)
  assert.deepEqual(all(state, 'product.missing').map(({ id, since, until: over, read: seen }) => [id, since, over, seen]), [[first.id, first.since, null, true]])
  fill()
  const again = state.now
  pass(state, 60)
  empty()
  assert.equal(state.now, again + HOUR + 1_000)
  assert.deepEqual(all(state, 'product.missing').map(({ since, until: over, read: seen }) => [since, over, seen]), [[state.now, null, false], [first.since, again, true]])
})

test('SC-132: ciò che cambia un’icona si vede nell’istante in cui succede, non al minuto dopo', () => {
  const state = newShop(), furniture = emptyShelf(state, 'rice'), customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0 })
  toShelf(state, furniture, 1, 'rice', 3)
  setWake(state, 'person', customer, 421_250)
  pass(state, 1)
  assert.deepEqual(open(state), [])
  // un cliente prende gli ultimi, e un quarto di minuto dopo suona la sua sveglia: nel gioco è la stessa cosa
  const { now } = state
  move(state, 'rice', 3, onShelf(furniture), { at: 'withCustomer', person: customer.id })
  advance(state, now + 900)
  assert.deepEqual(all(state, 'product.missing').map(({ since }) => since), [now + 250])
  // un cartellino nuovo cambia avviso e icona con il suo comando, anche se il tempo è fermo
  const still = newShop(), bare = put(still, ['wall-shelf-small', 4, 2, S]), viewer = new Viewer(still)
  const looks = (): unknown => { viewer.next(); return [all(still, 'product.missing').filter(({ until }) => until === null).map((one) => one.about), viewer.iconOf(bare)] }
  soldBefore(still, 'salt')
  must(still, assign(bare, [1], 'salt'))
  assert.deepEqual(looks(), [['salt'], ['empty', 1]])
  must(still, assign(bare, [1], null))
  assert.deepEqual(looks(), [[], null])
})

test('ME-112 e SC-131: ogni cassa avverte per le sue buste, da 50 in giù; senza più buste da nessuna parte porta a ordinarle', () => {
  const state = newShop(), one = put(state, ['checkout-compact', 9, 9, E]), two = put(state, ['checkout-compact', 5, 9, E])
  const bags = (): unknown[] => open(state).filter(({ code }) => code === 'checkout.bags').map(({ about: which, level, data, goTo }) => [which, level, data, goTo]).sort()
  const named = (id: Id): unknown => { const { model, number } = getById(state.furniture, id, 'l’arredo'); return { id, model, number } }
  const product = { page: { page: 'product', of: 'paper-bags' } }
  toShelf(state, one, 1, 'paper-bags', 51)
  pass(state, 1)
  assert.deepEqual(bags(), [[two, 'warning', { furniture: named(two), units: 0, then: 'order' }, product]])
  move(state, 'paper-bags', 1, onShelf(one), hand(state))
  pass(state, 1)
  // la cinquantesima è l'ultimo mazzetto; ce n'è una in mano al proprietario, e basta rifornire
  assert.deepEqual(bags(), [[one, 'warning', { furniture: named(one), units: 50, then: 'restock' }, { furniture: one }], [two, 'warning', { furniture: named(two), units: 0, then: 'restock' }, { furniture: two }]].sort())
  move(state, 'paper-bags', 1, hand(state), onShelf(two))
  buyGoods(state, ['paper-bags', 1])
  const arriving = { then: 'arrives', at: state.now + 2 * HOUR }
  assert.deepEqual(bags(), [[one, 'warning', { furniture: named(one), units: 50, ...arriving }, { furniture: one }], [two, 'warning', { furniture: named(two), units: 1, ...arriving }, { furniture: two }]].sort())
  // i pezzi di una non contano per l'altra
  toShelf(state, one, 1, 'paper-bags', 100)
  pass(state, 1)
  assert.deepEqual(open(state).filter(({ code }) => code === 'checkout.bags').map((notice) => notice.about), [two])
  // e per la merce in vendita le buste non contano mai
  assert.deepEqual(all(state, 'shop.nothingToSell'), [])
})

test('SC-131: un prodotto appena assegnato non è «finito»: lo è quando la sala l’ha avuto, e non ce n’è più. Prima del primo «Apri ora» non si legge nemmeno che non c’è niente in vendita', () => {
  const state = newShop(), furniture = put(state, ['wall-shelf-small', 4, 2, S]), viewer = new Viewer(state)
  must(state, assign(furniture, [1], 'rice'))
  pass(state, 1)
  viewer.next()
  assert.deepEqual([open(state), viewer.iconOf(furniture)], [[], null])
  openNow(state)
  pass(state, 1)
  assert.deepEqual(codes(open(state)), ['shop.nothingToSell'])
  // l'ultimo pezzo lo ha in mano un cliente, che non ha ancora pagato
  const customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0 })
  toShelf(state, furniture, 1, 'rice', 1)
  move(state, 'rice', 1, onShelf(furniture), { at: 'withCustomer', person: customer.id })
  watch(state)
  assert.deepEqual(codes(open(state)).sort(), ['product.missing', 'shop.nothingToSell'])
})

test('SC-131: «Sono arrivati … colli» se ne va da solo quando allo scarico non ce ne sono più', () => {
  const state = newShop(), arrived = (): number => open(state).filter(({ code }) => code === 'delivery.arrived').length
  advance(state, onTheWay(state, 30, [['rice', 20]]).arrives)
  move(state, 'rice', 10, { at: 'atDock', crate: 0 }, hand(state))
  pass(state, 1)
  assert.equal(arrived(), 1, 'uno è ancora lì')
  move(state, 'rice', 10, hand(state), onShelf(put(state, ['wall-shelf-large', 4, 2, S])))
  move(state, 'rice', 10, { at: 'atDock', crate: 1 }, hand(state))
  pass(state, 1)
  assert.equal(arrived(), 0)
})

test('SC-131: «Non c’è niente in vendita» tace se di un prodotto assegnato la merce è in viaggio, o la sta portando: resta l’avviso di quel prodotto', () => {
  const state = newShop(), shelf = emptyShelf(state, 'rice')
  openedBefore(state)
  const says = (): unknown => { pass(state, 1); return open(state).filter(({ code }) => code !== 'delivery.arrived').map(({ code, data }) => [code, data.then]).sort() }
  const both = (then: string): unknown => [['product.missing', then], ['shop.nothingToSell', undefined]], one = (then: string): unknown => [['product.missing', then]]
  assert.deepEqual(says(), both('order'))
  buyGoods(state, ['rice', 1])
  assert.deepEqual(says(), one('arrives'))
  // arrivata, c'è di nuovo qualcosa da fare; e finché la porta no
  advance(state, state.now + 2 * HOUR)
  assert.deepEqual(says(), both('restock'))
  must(state, restock(shelf, 1))
  assert.deepEqual(says(), one('coming'))
  pass(state, 30)
  assert.deepEqual(open(state).filter(({ code }) => code !== 'delivery.arrived'), [])
  // arrivata ma ancora sul camion: l'avviso di quel prodotto dice già di fare posto
  const full = newShop()
  openedBefore(full)
  emptyShelf(full, 'rice')
  for (let crate = 0; crate < 6; crate++) toDock(full, crate, 'penne', 24)
  const { arrives } = onTheWay(full, 30, [['rice', 10]])
  advance(full, arrives)
  assert.deepEqual(open(full).filter(({ code }) => code === 'product.missing' || code === 'shop.nothingToSell').map(({ code, data }) => [code, data.then]), one('aboard'))
  // la merce in viaggio di un prodotto che in sala non ha un ripiano non conta: c'è da assegnarlo
  const other = newShop()
  openedBefore(other)
  put(other, ['wall-shelf-small', 4, 2, S])
  buyGoods(other, ['rice', 1])
  pass(other, 1)
  assert.deepEqual(codes(open(other)), ['shop.nothingToSell'])
})

test('SC-131, PA-127 e SC-126: chiuso, e nessuna cassa pronta ha una busta: per questo non si può aprire, ed è urgente; se una ne ha, o se è già aperto, no', () => {
  const state = newShop(), one = put(state, ['checkout-compact', 9, 9, E]), two = put(state, ['checkout-compact', 5, 9, E])
  const bags = () => open(state).filter(({ code }) => code === 'checkout.bags').sort((a, b) => Number(a.about) - Number(b.about)).map(({ about: which, level, data, since }) => [which, level, data.stops, since])
  pass(state, 1)
  const first = state.now
  assert.deepEqual(bags(), [[one, 'urgent', 'opening', first], [two, 'urgent', 'opening', first]])
  assert.deepEqual([sayNotice(last(state, 'checkout.bags', one), 'it').second, bell(state).worst], ['Il negozio non può aprire. Ordina un collo di buste.', 'urgent'])
  assert.deepEqual(order(state, { do: 'shop.open' }), { ok: false, why: { code: 'open.noBags', then: 'order' } }, 'lo stesso motivo di «Apri ora»')
  read(state, ...open(state))
  // basta una busta in una: il negozio può aprire, e per l'altra cassa è solo un avviso. Il livello è cambiato, e torna da leggere
  toShelf(state, one, 1, 'paper-bags', 1)
  pass(state, 1)
  const then = state.now
  assert.deepEqual(bags(), [[one, 'warning', undefined, then], [two, 'warning', undefined, then]])
  assert.deepEqual(open(state).filter(({ code }) => code === 'checkout.bags').map((notice) => notice.read), [false, false])
  // finite tutte quando è già aperto, e senza nessuno in fila, non è fermo niente
  openNow(state)
  move(state, 'paper-bags', 1, onShelf(one), hand(state))
  pass(state, 1)
  assert.deepEqual(bags(), [[one, 'warning', undefined, then], [two, 'warning', undefined, then]])
  must(state, { do: 'shop.close' })
  assert.deepEqual(bags().map(([which, level, stops]) => [which, level, stops]), [[one, 'urgent', 'opening'], [two, 'urgent', 'opening']], 'appena chiude, non al minuto dopo')
})

test('PA-65 e SC-131: non c’è niente in vendita: solo se c’è un ripiano da riempire, o se è aperto; le buste di una cassa non si vendono', () => {
  const state = newShop(), checkout = put(state, ['checkout-compact', 9, 9, E]), rack = put(state, ['storage-rack-small', 15, 2, S])
  toShelf(state, checkout, 1, 'paper-bags', 100)
  toShelf(state, rack, 1, 'rice', 20)
  pass(state, 1)
  assert.deepEqual(open(state), [], 'chiuso, e senza scaffali: chi gioca lo sa già')
  openNow(state)
  pass(state, 1)
  assert.deepEqual(open(state).map(({ code, level, about: which, data, goTo }) => [code, level, which, data, goTo]), [['shop.nothingToSell', 'warning', null, {}, { page: { page: 'build' } }]])
  closeNow(state)
  pass(state, 1)
  assert.deepEqual(open(state), [])
  const furniture = put(state, ['wall-shelf-small', 4, 2, S])
  pass(state, 1)
  assert.deepEqual(open(state).map(({ code, goTo }) => [code, goTo]), [['shop.nothingToSell', { furniture }]])
  toShelf(state, furniture, 1, 'salt', 1)
  pass(state, 1)
  assert.deepEqual(open(state), [])
})

test('SC-131 e ME-36: il magazzino è pieno solo se manca il posto, non lo scaffale: conta i colli che lì starebbero', () => {
  const state = newShop(), full = (): unknown => open(state).filter(({ code }) => code === 'stockroom.full').map(({ level, about: which, data, goTo }) => [level, which, data, goTo])
  const says = (crates: number): unknown => [['warning', null, { crates }, { cell: lot(18, 9), page: { page: 'dock' } }]]
  toDock(state, 0, 'rice', 10)
  toDock(state, 1, 'fresh-milk', 24)
  pass(state, 1)
  assert.deepEqual(full(), [], 'nel retro non c’è ancora nemmeno uno scaffale')
  const rack = put(state, ['storage-rack-small', 15, 2, S])
  pass(state, 1)
  assert.deepEqual(full(), [], 'il riso ci starebbe: lo si porta quando si vuole')
  // un modulo pieno di sale, l'altro con posto per cinque pezzi di riso
  toShelf(state, rack, 2, 'salt', 125)
  toShelf(state, rack, 1, 'rice', 95)
  pass(state, 1)
  assert.deepEqual(full(), says(1), 'il latte vuole il freddo: per lui manca lo scaffale')
  toDock(state, 2, 'rice', 10)
  toDock(state, 3, 'penne', 24)
  pass(state, 1)
  assert.deepEqual(full(), says(3))
  // uno scaffale in un pacco non tiene ancora niente; montato sì
  const cold = put(state, ['cold-storage-rack', 17, 2, S], 'parcel')
  pass(state, 1)
  assert.deepEqual(full(), says(3))
  getById(state.furniture, cold, 'l’arredo').state = 'ready'
  toShelf(state, cold, 1, 'butter', 250)
  toShelf(state, cold, 2, 'butter', 240)
  pass(state, 1)
  assert.deepEqual(full(), says(4))
  // cinque pezzi in mano tengono ancora il loro posto (ME-07); posati no, e sui dieci posti liberi due colli non ci stanno: il primo entra, il secondo resta
  move(state, 'rice', 5, { at: 'inStockroom', furniture: rack, shelf: 1 }, hand(state))
  pass(state, 1)
  assert.deepEqual(full(), says(4))
  const rice = emptyShelf(state, 'rice')
  move(state, 'rice', 5, hand(state), onShelf(rice))
  pass(state, 1)
  assert.deepEqual(full(), says(3))
  // un collo che qualcuno sta andando a prendere non è rimasto lì: del latte e delle penne nessuno si occupa
  must(state, restock(rice, 1))
  assert.deepEqual(full(), says(2))
  // se il collo sta andando nell'ultimo posto libero, il magazzino non sembra pieno proprio mentre lo si riempie
  const last = newShop(), only = put(last, ['storage-rack-small', 15, 2, S])
  toShelf(last, only, 1, 'salt', 125)
  toShelf(last, only, 2, 'rice', 90)
  toDock(last, 0, 'rice', 10)
  must(last, work({ kind: 'store' }))
  for (let minute = 0; minute < 10; minute++) { pass(last, 1); assert.deepEqual(open(last), []) }
  assert.deepEqual([last.tasks, last.dock[0], shelf(last, only, 2).units], [[], null, 100])
})

test('ME-35 e SC-131: ciò che non trova posto resta sul camion, e si dice; quando scende l’avviso si chiude e il conto della consegna torna, senza rifarsi leggere', () => {
  const state = newShop(), { arrives } = onTheWay(state, 30, [['rice', 75]])
  advance(state, arrives)
  sound(state)
  const held = last(state, 'truck.holding'), day = last(state, 'delivery.arrived')
  assert.deepEqual([held.level, held.about, held.since, about(held)], ['warning', null, arrives, [{ crates: 2 }, { cell: lot(18, 9), page: { page: 'dock' } }]])
  assert.deepEqual([day.level, about(day)], ['info', [{ crates: 8, stockroom: 0, dock: 6 }, { page: { page: 'stockroom' } }]])
  read(state, day)
  assert.equal(last(state, 'delivery.arrived').until, arrives)
  const furniture = emptyShelf(state, 'rice')
  move(state, 'rice', 10, { at: 'atDock', crate: 3 }, hand(state))
  must(state, go(8, 8))
  assert.deepEqual([last(state, 'truck.holding').data, last(state, 'delivery.arrived').data], [{ crates: 2 }, { crates: 8, stockroom: 0, dock: 6 }], 'in mano, il suo posto è ancora occupato')
  move(state, 'rice', 10, hand(state), onShelf(furniture))
  must(state, go(8, 8))
  assert.deepEqual([last(state, 'truck.holding').data, last(state, 'delivery.arrived').data], [{ crates: 1 }, { crates: 8, stockroom: 0, dock: 7 }])
  // e quando a liberare il posto è chi lavora, scende con la sua sveglia: qui quella con cui comincia a camminare
  move(state, 'rice', 10, { at: 'atDock', crate: 0 }, hand(state))
  move(state, 'rice', 10, hand(state), onShelf(furniture))
  advance(state, arrives + 100)
  assert.deepEqual([open(state).map(({ code, data }) => [code, data]), last(state, 'delivery.arrived').data], [[['truck.holding', { crates: 1 }]], { crates: 8, stockroom: 0, dock: 8 }], 'non ha un’icona: si chiude al minuto')
  pass(state, 1)
  assert.equal(last(state, 'truck.holding').until, arrives + 1_000)
  assert.deepEqual([all(state, 'delivery.arrived').length, last(state, 'delivery.arrived')], [1, { ...day, read: true, until: arrives, data: { crates: 8, stockroom: 0, dock: 8 } }])
})

test('ME-41 e SC-131: l’avviso dice solo l’ultima consegna del giorno, e torna da leggere con la sua ora; due nello stesso momento si sommano; un collo diviso conta allo scarico', () => {
  const state = newShop(), rack = put(state, ['storage-rack-small', 15, 2, S])
  // posto per venticinque pezzi di riso: due colli e mezzo
  toShelf(state, rack, 1, 'rice', 75)
  toShelf(state, rack, 2, 'salt', 125)
  const first = onTheWay(state, 20, [['rice', 40]]), second = onTheWay(state, 50, [['fresh-milk', 24]]), together = onTheWay(state, 50, [['salt', 20]]), later = onTheWay(state, 24 * 60, [['penne', 24]])
  advance(state, first.arrives)
  assert.deepEqual([last(state, 'delivery.arrived').data, last(state, 'delivery.arrived').since], [{ crates: 4, stockroom: 2, dock: 2 }, first.arrives])
  const { id } = last(state, 'delivery.arrived')
  read(state, last(state, 'delivery.arrived'))
  assert.deepEqual(open(state).filter(({ code }) => code === 'delivery.arrived'), [], 'letto, è finito')
  assert.equal(together.arrives, second.arrives)
  advance(state, second.arrives)
  assert.deepEqual(all(state, 'delivery.arrived').map(({ id: same, data, since, until, read: seen }) => [same, data, since, until, seen]), [[id, { crates: 2, stockroom: 0, dock: 2 }, second.arrives, null, false]])
  advance(state, later.arrives)
  assert.deepEqual(all(state, 'delivery.arrived').map(({ data, since }) => [data, since]), [[{ crates: 1, stockroom: 0, dock: 1 }, later.arrives], [{ crates: 2, stockroom: 0, dock: 2 }, second.arrives]])
})

test('CO-58, CO-63 e SC-126: un pacco arrivato si chiude nell’istante in cui è montato, e nasce quello dell’arredo pronto; letto non basta, finché non ha un prodotto', () => {
  const state = newShop(), icons = (): unknown[] => takeFrame(state).changes.filter((change) => change.is === 'icon').map((change) => { const { icon, at: when } = change as Extract<Change, { is: 'icon' }>; return [icon, when] })
  // comprato a metà di un minuto, arriva a metà di un minuto
  advance(state, 421_234)
  const id = must(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(4, 2), facing: S }, cost: 15_000 }), furniture = { id, model: 'wall-shelf-small', number: 1 }
  pass(state, 59)
  assert.deepEqual([open(state), icons()], [[], []], 'una sagoma non è ancora arrivata')
  pass(state, 1)
  const arrived = 421_234 + HOUR
  assert.deepEqual(open(state).map(({ code, level, about: which, data, since, goTo }) => [code, level, which, data, since, goTo]), [['parcel.arrived', 'info', id, { furniture }, arrived, { furniture: id }]])
  assert.deepEqual(icons(), [['build', arrived]])
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: id } })
  while (all(state, 'furniture.ready').length === 0) advance(state, state.now + 100)
  sound(state)
  const ready = last(state, 'furniture.ready')
  assert.notEqual(ready.since % 1_000, 0, 'non ha aspettato il minuto')
  assert.equal(last(state, 'parcel.arrived').until, ready.since)
  assert.deepEqual(icons(), [[null, ready.since]])
  assert.deepEqual([ready.level, ready.about, ready.data, ready.goTo, ready.until], ['info', id, { furniture, then: 'product' }, { furniture: id }, null])
  read(state, ready, last(state, 'parcel.arrived'))
  assert.deepEqual([last(state, 'furniture.ready').read, last(state, 'furniture.ready').until], [true, null])
  assert.ok(open(state).some(({ code }) => code === 'furniture.ready'))
  label(state, id, 'salt')
  pass(state, 1)
  assert.equal(last(state, 'furniture.ready').until, state.now - (state.now % 1_000))
  // svuotato e senza cartellino non è «pronto» un'altra volta
  shelf(state, id).label = null
  pass(state, 1)
  assert.deepEqual(open(state).filter(({ code }) => code === 'furniture.ready'), [])
})

test('SC-126 e SC-131: una cassa montata dice che da lì si serve, uno scaffale del retro che riceve la merce: letti, sono finiti; venduti, anche', () => {
  for (const [model, then, col, row] of [['checkout-compact', 'serve', 9, 9], ['storage-rack-small', 'store', 15, 2]] as const) {
    const state = newShop(), id = put(state, [model, col, row, S], 'parcel')
    must(state, { do: 'owner.work', work: { kind: 'build', furniture: id } })
    while (all(state, 'furniture.ready').length === 0) advance(state, state.now + 1_000)
    const ready = last(state, 'furniture.ready')
    assert.deepEqual([ready.data, ready.goTo], [{ furniture: { id, model, number: 1 }, then }, { furniture: id }])
    read(state, ready)
    assert.deepEqual([last(state, 'furniture.ready').until, open(state).some(({ code }) => code === 'furniture.ready')], [state.now, false])
  }
  // venduto prima di scegliere il prodotto: non c'è più niente da fare, e non porta più da nessuna parte
  const state = newShop(), id = put(state, ['wall-shelf-small', 4, 2, S], 'parcel')
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: id } })
  while (all(state, 'furniture.ready').length === 0) advance(state, state.now + 1_000)
  must(state, { do: 'furniture.sell', furniture: id, value: 0 })
  assert.deepEqual([last(state, 'furniture.ready').until, last(state, 'furniture.ready').goTo], [state.now, {}])
  // un arredo già pronto quando lo si paga non passa di qui (CO-20). Nella fase 1 non se ne compra nessuno: lo posa il comando di sviluppo
  assert.ok(applyDev(state, { do: 'dev.furniture', model: 'wall-shelf-small', place: { ...lot(6, 2), facing: S } }).ok)
  assert.equal(all(state, 'furniture.ready').length, 1)
})

test('SO-34 e SC-126: a mezzanotte il conto del giorno è un avviso, con i soldi di quel giorno; letto, è finito', () => {
  const state = newShop()
  buyGoods(state, ['rice', 2], ['salt', 1])
  advance(state, DAY - 1)
  assert.deepEqual(all(state, 'day.closed'), [])
  advance(state, DAY)
  const closed = last(state, 'day.closed')
  // due colli di riso da dieci a 2 €, uno di sale da venti a 0,40 €, e il trasporto: si paga tutto quel giorno (SO-17)
  const spent = 2 * 10 * 200 + 20 * 40 + 150 + 3 * 50
  assert.deepEqual([closed.level, closed.about, closed.since, about(closed)], ['info', null, DAY, [{ day: 1, money: -spent }, { page: { page: 'account', of: 1 } }]])
  read(state, closed)
  assert.equal(last(state, 'day.closed').until, DAY)
  advance(state, 2 * DAY)
  assert.deepEqual(all(state, 'day.closed').map(({ data, until }) => [data, until]), [[{ day: 2, money: 0 }, null], [{ day: 1, money: -spent }, DAY]])
})

test('SC-130: quelli finiti, e quelli che nessuno ha letto, si ritrovano per sette giorni; un problema che c’è ancora resta', () => {
  const state = newShop(), furniture = emptyShelf(state, 'rice')
  emptyShelf(state, 'salt', 6)
  pass(state, 1)
  toShelf(state, furniture, 1, 'rice', 1)
  pass(state, 1)
  const days = (): unknown[] => week(state).filter(({ code }) => code === 'day.closed').map(({ data }) => data.day)
  // oggi è l'ottavo: i sette prima ci sono tutti
  advance(state, 8 * DAY - 1)
  assert.deepEqual(all(state, 'product.missing').map((one) => [one.about, one.until === null]).sort(), [['rice', false], ['salt', true]])
  assert.deepEqual(days(), [7, 6, 5, 4, 3, 2, 1])
  advance(state, 8 * DAY)
  assert.deepEqual(all(state, 'product.missing').map((one) => one.about), ['salt'])
  // il conto del giorno 1 è nato a mezzanotte, quando il 2 era già cominciato
  assert.deepEqual(days(), [8, 7, 6, 5, 4, 3, 2, 1])
  advance(state, 9 * DAY)
  assert.deepEqual(days(), [9, 8, 7, 6, 5, 4, 3, 2])
  assert.equal(last(state, 'product.missing').since, 421_000)
})

test('SC-124: la finestrella va dal più grave, poi dal più recente; «sette giorni» mostra anche quelli finiti', () => {
  const state = newShop(), rice = emptyShelf(state, 'rice')
  openedBefore(state)
  put(state, ['storage-rack-small', 15, 2, S], 'parcel')
  pass(state, 1)
  emptyShelf(state, 'salt', 6)
  pass(state, 1)
  assert.deepEqual(open(state).map(({ code, about: which, since }) => [code, which, since]).slice(0, 3), [['product.missing', 'salt', 422_000], ['product.missing', 'rice', 421_000], ['shop.nothingToSell', null, 421_000]])
  assert.deepEqual(open(state).map(({ level }) => level), ['warning', 'warning', 'warning', 'info'])
  toShelf(state, rice, 1, 'rice', 1)
  pass(state, 1)
  assert.deepEqual(codes(open(state)), ['product.missing', 'parcel.arrived'])
  assert.deepEqual(codes(week(state)), ['product.missing', 'product.missing', 'shop.nothingToSell', 'parcel.arrived'])
  // chi chiede qualcosa che non esiste vede quelli da sistemare
  assert.deepEqual((readPage(state, { page: 'notices', show: 'mese' }) as NoticesPage).notices, open(state))
})

test('SC-124 e SC-129: la campana conta quelli da leggere, ha il colore del più grave ancora aperto, e per cinque minuti dice i nuovi', () => {
  const state = newShop(), look = (): unknown => { const { unread, worst, fresh } = bell(state); return [unread, worst, fresh.map((one) => one.about)] }
  assert.deepEqual(look(), [0, null, []])
  put(state, ['storage-rack-small', 15, 2, S], 'parcel')
  pass(state, 1)
  assert.deepEqual(look(), [1, 'info', []], 'un’informazione fa solo salire il numero')
  const rice = emptyShelf(state, 'rice'), other = put(state, ['wall-shelf-small', 8, 2, S])
  toShelf(state, other, 1, 'penne', 1)
  pass(state, 1)
  assert.deepEqual(look(), [2, 'warning', ['rice']])
  advance(state, 422_000 + 5 * 1_000 - 1)
  assert.deepEqual(look(), [2, 'warning', ['rice']])
  advance(state, 422_000 + 5 * 1_000)
  assert.deepEqual(look(), [2, 'warning', []])
  // se ne legge uno alla volta; e letto non vuol dire risolto: il colore resta (SC-126)
  read(state, last(state, 'parcel.arrived'))
  assert.deepEqual(look(), [1, 'warning', []])
  read(state, ...open(state))
  assert.deepEqual(look(), [0, 'warning', []])
  // uno appena nato, se lo si legge, non passa più sotto la campana
  emptyShelf(state, 'salt', 6)
  pass(state, 1)
  assert.deepEqual(look(), [1, 'warning', ['salt']])
  read(state, last(state, 'product.missing', 'salt'))
  assert.deepEqual(look(), [0, 'warning', []])
  toShelf(state, rice, 1, 'rice', 1)
  toShelf(state, state.furniture[state.furniture.length - 1].id, 1, 'salt', 1)
  pass(state, 1)
  assert.deepEqual(look(), [0, 'info', []])
  // nato a metà di un minuto, esce quando cambia l'ora che si legge: la barra cambia una volta sola
  const { now } = state, customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0 })
  setWake(state, 'person', customer, now + 500)
  move(state, 'penne', 1, onShelf(other), { at: 'withCustomer', person: customer.id })
  advance(state, now + 5 * 1_000 + 900)
  assert.deepEqual([last(state, 'product.missing', 'penne').since, look()], [now + 500, [1, 'warning', ['penne']]])
  advance(state, now + 6 * 1_000)
  assert.deepEqual(look(), [1, 'warning', []])
})

test('SC-126: leggere un avviso che non c’è più, o due volte, non rompe niente; una mossa scritta male si rifiuta', () => {
  const state = newShop()
  advance(state, DAY)
  const { id } = last(state, 'day.closed')
  must(state, { do: 'notice.read', notices: [id, 99_999, id] })
  const { until } = last(state, 'day.closed')
  pass(state, 5)
  must(state, { do: 'notice.read', notices: [id] })
  assert.equal(last(state, 'day.closed').until, until, 'l’ora in cui è finito non cambia')
  const before = fingerprint(state)
  must(state, { do: 'notice.read', notices: [] })
  assert.equal(fingerprint(state), before)
  for (const notices of [undefined, id, ['1'], [1.5], [null]]) {
    assert.deepEqual(order(state, { do: 'notice.read', notices } as never), { ok: false, why: { code: 'impossible' } }, JSON.stringify(notices))
  }
  assert.equal(fingerprint(state), before)
})

test('di colpo, un decimo alla volta o a salti qualsiasi gli avvisi sono gli stessi, anche salvando e riaprendo a metà', () => {
  const story = (): State => {
    const state = newShop(), furniture = emptyShelf(state, 'rice')
    put(state, ['checkout-compact', 9, 9, E])
    advance(state, 420_321)
    must(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(6, 2), facing: S }, cost: 15_000 })
    onTheWay(state, 40, [['rice', 75], ['paper-bags', 100]])
    onTheWay(state, 19 * 60, [['salt', 20]])
    must(state, go(12, 5))
    assert.equal(shelf(state, furniture).label, 'rice')
    return state
  }
  const end = 420_321 + DAY + 700, leap = story(), steps = story(), odd = story()
  advance(leap, end)
  while (steps.now < end) advance(steps, Math.min(end, steps.now + 100))
  let saved = odd
  for (let turn = 0; saved.now < end; turn++) {
    advance(saved, Math.min(end, saved.now + [1, 999, 1_000, 61_234, 300_000][turn % 5]))
    if (turn % 7 === 0) saved = unpack(JSON.parse(JSON.stringify(pack(saved))))
  }
  assert.ok(leap.notices.length > 5, `sono ${leap.notices.length}`)
  assert.deepEqual(steps.notices, leap.notices)
  assert.deepEqual(saved.notices, leap.notices)
  assert.equal(fingerprint(steps), fingerprint(leap))
})

test('SC-132: l’icona e l’avviso compaiono e spariscono insieme: scatola vuota sul ripiano finito e sulla cassa senza buste, chiave sul pacco (di AS-103 qui c’è solo quale icona)', () => {
  const state = newShop(), fridge = put(state, ['fridge-single-door', 5, 2, S]), checkout = put(state, ['checkout-compact', 9, 9, E]), other = put(state, ['fridge-single-door', 8, 2, S])
  /** L'icona di ognuno, tranne ciò che sta sul piazzale: c'era già. */
  const icons = (): unknown => state.furniture.filter(({ model }) => !isYard(model)).map(({ id }) => viewer.iconOf(id))
  toShelf(state, fridge, 1, 'butter', 4)
  toShelf(state, fridge, 3, 'fresh-milk', 2)
  toShelf(state, checkout, 1, 'paper-bags', 40)
  toShelf(state, other, 1, 'butter', 1)
  soldBefore(state, 'butter', 'fresh-milk')
  const viewer = new Viewer(state), look = (): unknown => { viewer.next(); viewer.same(); return icons() }
  pass(state, 1)
  assert.deepEqual([look(), codes(open(state))], [[null, null, null], ['checkout.bags']], 'con quaranta buste l’avviso c’è, l’icona no')
  // il latte è finito: il terzo ripiano. Poi il burro di questo frigo: nell'altro ce n'è ancora, e non è finito
  move(state, 'fresh-milk', 2, onShelf(fridge, 3), hand(state))
  pass(state, 1)
  assert.deepEqual(look(), [['empty', 3], null, null])
  move(state, 'butter', 4, onShelf(fridge, 1), hand(state))
  pass(state, 1)
  assert.deepEqual(look(), [['empty', 3], null, null])
  // finito anche lì: dei due ripiani del frigo si dice il primo, e l'icona è su tutti gli arredi che ne hanno uno
  move(state, 'butter', 1, onShelf(other), hand(state))
  move(state, 'paper-bags', 40, onShelf(checkout), hand(state))
  pass(state, 1)
  assert.deepEqual(look(), [['empty', 1], ['empty', 1], ['empty', 1]])
  put(state, ['wall-shelf-small', 11, 2, S], 'parcel')
  move(state, 'butter', 5, hand(state), onShelf(fridge, 1))
  move(state, 'paper-bags', 1, hand(state), onShelf(checkout))
  pass(state, 1)
  assert.deepEqual(look(), [['empty', 3], null, null, ['build', undefined]])
  // un arredo che non c'è più si porta via la sua
  must(state, { do: 'furniture.sell', furniture: state.furniture[state.furniture.length - 1].id, value: 0 })
  assert.deepEqual(look(), [['empty', 3], null, null])
})
