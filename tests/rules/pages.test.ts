// Le pagine vere, confrontate con gli esempi di quelle finte: stessi campi e, nella stessa situazione, le stesse risposte.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture } from '../../src/catalog'
import { advance, readPage, type State } from '../../src/rules'
import { goToCheckout } from '../../src/rules/checkout/line'
import { applyDev } from '../../src/rules/commands/dev'
import { moveUnits } from '../../src/rules/goods/move'
import { transportFor } from '../../src/rules/goods/transport'
import { openNow } from '../../src/rules/hours/opening'
import { gaveUp } from '../../src/rules/money/days'
import { ownerOf } from '../../src/rules/people/owner'
import { addFurniture } from '../../src/rules/plan/furniture'
import { getById, newId } from '../../src/rules/state'
import { lot, type CatalogId, type Id } from '../../src/shared/basics'
import type { Notice } from '../../src/shared/notices'
import type { PageBase, PageRequest } from '../../src/shared/pages'
import type { BarPage } from '../../src/shared/pages/bar'
import type { BuildPage, Quote } from '../../src/shared/pages/build'
import type { FurniturePage, ShelfCard, ThingPage } from '../../src/shared/pages/furniture'
import type { NoticesPage } from '../../src/shared/pages/notices'
import type { OwnerPage } from '../../src/shared/pages/owner'
import type { ParcelPage } from '../../src/shared/pages/parcel'
import type { SalePage } from '../../src/shared/pages/sale'
import { EXAMPLES, PAGES } from '../../src/stand-in/rules/pages'
import { filled, known } from '../shared/not-filled'
import { E, N, S, W, put, type Piece } from './placing'
import { assign, customerAt, doNow, inHand, instead, label, restock, restockProduct, standAt, takeBack, work } from './errands'
import { line, receipt } from './sales'
import { go, must, newShop, pass } from './shop'
import { atDock, onShelves, onTheWay, soldBefore, toDock, toHand, toShelf } from './stock'
import { come } from './visits'

/** Le pagine finte, con quelle che per ora hanno solo gli esempi, senza i campi che le regole vere non riempiono ancora: sono in tests/shared/not-filled.ts. */
const FAKE = known({ ...PAGES, ...EXAMPLES })
/** Quelle che le regole non sanno ancora riempire: chi ne scrive una la toglie da qui e la aggiunge alla prova qui sotto. */
const NOT_YET: readonly (keyof typeof FAKE)[] = ['replace']

/** Un pulsante che non c'è. «Sostituisci» (CO-78) e i pezzi che vanno dentro (CO-127) le regole vere non li fanno ancora. */
const HIDDEN = { code: 'impossible' } as const
const sold = (page: BuildPage): BuildPage => ({ ...page, walls: page.walls.filter(({ piece }) => !WITHOUT_MODEL.includes(piece)) })
const WITHOUT_MODEL = ['structure-automatic-door', 'structure-partition-with-window', 'structure-low-wall', 'structure-glass-partition', 'structure-interior-double-door']

/** Una partita nuova con tanti soldi quanti ne servono. */
function shopWithBalance(balance: number): State {
  const state = newShop()
  applyDev(state, { do: 'dev.money', more: balance - 150_000 })
  return state
}
const read = <Page extends PageBase = PageBase>(state: State, page: string, of?: PageRequest['of']) => readPage(state, of === undefined ? { page } : { page, of }) as Page | null
const quoteOf = (state: State, model: CatalogId): Quote => read<BuildPage>(state, 'build', model)!.quote!
const owned = (state: State, [model, col, row, facing]: Piece): Id =>
  addFurniture(state, { model, place: { ...lot(col, row), facing }, paid: getFurniture(model).price, state: 'ready' }).id
const buy = (state: State, model: CatalogId, col: number, row: number): Id =>
  must(state, { do: 'furniture.buy', model, place: { ...lot(col, row), facing: S }, cost: getFurniture(model).price })

/** I campi di una pagina, con il loro genere. Dentro `can` conta quali pulsanti ci sono; dentro `says` solo che c'è una frase. */
function fieldsOf(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) return value.length > 0 ? fieldsOf(value[0], `${path}[]`) : [`${path}[]`]
  if (typeof value !== 'object' || value === null) return [`${path}: ${typeof value}`]
  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))
  if (path.endsWith('says')) return [path]
  return path.endsWith('can') ? entries.map(([button]) => `${path}.${button}`) : entries.flatMap(([key, inside]) => fieldsOf(inside, path ? `${path}.${key}` : key))
}
/** Senza l'istante e senza l'id, che dipendono dalla partita. */
const still = <Page extends PageBase>(page: Page | null): unknown => ({ ...page, at: 0, id: 0 })
const withoutCan = (shelves: readonly ShelfCard[]): unknown => shelves.map(({ can, ...shelf }) => ({ ...shelf, buttons: Object.keys(can).sort() }))

/** Il decimo giorno: di ognuno uno scontrino, e uno che non ha trovato il riso sul suo ripiano. */
function laterShop(): State {
  const state = newShop()
  const shelf = owned(state, ['wall-shelf-small', 11, 2, S]), furniture = { id: shelf, model: 'wall-shelf-small', number: 1 }
  must(state, assign(shelf, [1], 'rice'))
  for (let day = 1; day < 10; day++) {
    receipt(state, [line('rice', 1)])
    gaveUp(state, { cause: 'missing', product: 'rice', lost: 300, moment: { at: state.now, shelf: { furniture, shelf: 1 }, inStockroom: 0, atDock: 0, owner: { code: 'owner.build', furniture } } })
    advance(state, state.now + 1_440_000)
  }
  receipt(state, [line('rice', 1)])
  return state
}
/** La mattina dopo un salto: la sera prima è arrivato di tutto, e il proprietario ha montato uno scaffale. In sala qualcosa c'è già, così il primo avviso è quello di mezzanotte. */
function nightShop(): State {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 11, 2, S], 'parcel')
  toShelf(state, owned(state, ['wall-shelf-small', 8, 2, S]), 1, 'salt', 1)
  advance(state, 21 * 60_000)
  put(state, ['fridge-single-door', 4, 2, S], 'ghost')
  onTheWay(state, 60, [['rice', 10], ['fresh-milk', 24]])
  must(state, work({ kind: 'build', furniture: shelf }))
  must(state, { do: 'time.skip', before: 0 })
  advance(state, state.now + 11 * 60_000)
  return state
}

/** Due retri, e una cassa in sala: tolto un divisorio fra la sala e il primo retro, diventerebbero una sala sola (CO-27). */
function divided(): State {
  const state = newShop()
  owned(state, ['checkout-compact', 9, 9, E])
  must(state, { do: 'building.grow', portion: 1, at: lot(21, 3), room: 'back', cost: 2_500, value: 0 })
  must(state, { do: 'wall.put', piece: 'structure-interior-door', at: { ...lot(21, 3), side: 'west' }, cost: 14_000, value: 0 })
  return state
}

type Compared = readonly (readonly [aspect: keyof typeof FAKE, page: PageBase | null])[]
test('ogni pagina vera ha gli stessi campi di quella finta', () => {
  const state = shopWithBalance(1_000_000)
  // ieri si è venduto del latte: se no non si sa per quanti giorni basta
  receipt(state, [line('fresh-milk', 1)])
  advance(state, state.now + 1_440_000)
  const ghost = buy(state, 'fridge-single-door', 8, 2), fridge = owned(state, ['fridge-double-door', 4, 2, S]), rack = owned(state, ['storage-rack-small', 15, 2, S])
  toShelf(state, fridge, 1, 'butter', 1)
  toShelf(state, rack, 1, 'rice', 1)
  must(state, assign(rack, [1], 'rice'))
  soldBefore(state, 'fresh-milk')
  must(state, assign(fridge, [2], 'fresh-milk'))
  toHand(state, 'spaghetti', 20)
  toDock(state, 0, 'flour', 12)
  // alla merce del carrello non manca niente, come in quello d'esempio; e il primo degli avvisi è quello del latte
  owned(state, ['wall-shelf-small', 11, 2, S])
  state.furniture.at(-1)!.shelves[0].label = 'spaghetti'
  toDock(state, 1, 'fresh-milk', 24)
  advance(state, onTheWay(state, 60, [['penne', 24], ['fresh-milk', 24]]).arrives - 1_000)
  const cart = [{ product: 'penne', crates: 1 }]
  // il conto di ieri, e un registro con dei giorni di cui resta solo il totale
  const later = laterShop(), money: Compared = [['account', read(later, 'account', 9)], ['ledger', read(later, 'ledger')], ['level', read(later, 'level')], ['prices', read(later, 'prices')]]
  // una cassa con la fila, e nessuno che serve
  const crowded = newShop(), till = owned(crowded, ['checkout-compact', 9, 9, E])
  toShelf(crowded, till, 1, 'paper-bags', 100)
  goToCheckout(crowded, customerAt(crowded, 10, 9))
  pass(crowded, 1)
  const at = { ...lot(4, 12), side: 'north' } as const, bare = newShop()
  must(bare, { do: 'wall.put', piece: 'structure-window', at, cost: 15_000, value: 0 })
  must(bare, { do: 'building.grow', portion: 1, at: lot(1, 5), room: 'sales', cost: 2_500, value: 0 })
  const building: Compared = [['wallQuote', read(bare, 'build', 'structure-window')], ['wall', readPage(bare, { page: 'wall', of: at })], ['sign', read(bare, 'sign')],
    ['rooms', read(bare, 'rooms')], ['room', read(bare, 'room', 2)], ['innerWall', readPage(divided(), { page: 'wall', of: { ...lot(14, 2), side: 'west' } })]]
  const real: Compared = [
    ['bar', read(state, 'bar')], ['build', read(state, 'build')], ['quote', read(state, 'build', 'wall-shelf-small')],
    ['parcel', read(state, 'furniture', ghost)], ['furniture', read(state, 'furniture', fridge)], ['modules', read(state, 'furniture', rack)],
    ['owner', read(state, 'owner')], ['lots', read(state, 'lots')], ['order', read(state, 'order')], ['cart', readPage(state, { page: 'cart', cart })], ['orders', read(state, 'orders')],
    ['stockroom', read(state, 'stockroom')], ['opening', read(state, 'opening')], ['dock', read(state, 'dock')], ['truck', read(state, 'truck')], ['notices', read(state, 'notices')],
    ['assign', readPage(state, { page: 'assign', of: fridge, shelves: [1] })], ['product', read(state, 'product', 'fresh-milk')], ['sale', read(state, 'sale', fridge)],
    ['customer', read(state, 'customer', come(state, { taken: [line('fresh-milk', 1)] }).id)],
  ]
  const checkout = read(crowded, 'furniture', till), who = ownerOf(crowded).id
  for (const work of [{ kind: 'serve', station: till }, { kind: 'restockProduct', product: 'rice' }] as const) crowded.tasks.push({ id: newId(crowded), work, who, trips: [], toFill: [] })
  // una notte saltata: è arrivata della merce e un frigo, e il proprietario ha montato uno scaffale
  const night = nightShop()
  const all: readonly (readonly [State, Compared])[] = [[night, [['skipped', read(night, 'skipped')]]], [state, real], [later, money], [bare, building], [crowded, [['checkout', checkout], ['tasks', read(crowded, 'tasks')]]]]
  assert.deepEqual([...all.flatMap(([, pages]) => pages.map(([aspect]) => aspect)), ...NOT_YET].sort(), Object.keys(FAKE).sort(), 'ce ne sono tante quante quelle finte')
  for (const page of NOT_YET) assert.throws(() => read(state, page), `«${page}» ormai c'è: va confrontata anche lei`)
  for (const [its, pages] of all) for (const [aspect, page] of pages) {
    // gli avvisi non sono appena nati: la riga sotto la campana è vuota, come nell'esempio senza avvisi
    const fake = aspect === 'bar' ? { ...FAKE.bar.full, bell: { ...FAKE.bar.full.bell, fresh: [] } } : FAKE[aspect].full
    // un preventivo con l'avviso, e la vendita dell'ultimo scaffale, hanno un testo dove di solito c'è `null`
    const fields = (one: unknown) => [...new Set(fieldsOf(one).map((field) => field.replace(/^(quote\.short|last): .*/, '$1')))]
    assert.deepEqual(filled(aspect, page), [], `«${aspect}» ormai lo riempie: va tolto da tests/shared/not-filled.ts`)
    assert.deepEqual(fields(page), fields(fake), aspect)
    assert.equal(page!.page, fake.page)
    assert.equal(page!.at, its.now)
  }
})

test('la barra: il primo minuto di una partita, e quella disegnata in SC-28 (SC-29)', () => {
  const state = newShop()
  assert.deepEqual(read(state, 'bar'), FAKE.bar.empty)
  const later = shopWithBalance(3_648_000), shelf = owned(later, ['fridge-single-door', 11, 2, S])
  // tre prodotti hanno un ripiano, e non ce n'è nemmeno un pezzo: sono da riordinare (SC-33)
  for (const [index, product] of ['fresh-milk', 'butter', 'yogurt'].entries()) must(later, assign(shelf, [index + 1], product))
  advance(later, ((33 * 24 + 11) * 60 + 24) * 1_000)
  Object.assign(later.growth, { level: 12, xp: 1_450, points: 4 })
  openNow(later)
  must(later, { do: 'time.pause', on: false })
  // quella disegnata ha tre avvisi da leggere: sono nella prova dopo. Qui ci sono i conti dei giorni, e che si è aperto senza niente in vendita
  must(later, { do: 'notice.read', notices: read<NoticesPage>(later, 'notices')!.notices.map(({ id }) => id) })
  assert.deepEqual(read(later, 'bar'), { ...FAKE.bar.full, bell: { unread: 0, worst: 'warning', fresh: [] } })
})

test('la campana di SC-28 e la sua finestrella: alle 11:24 del giorno 34 manca il latte, e i colli delle 10:40 non sono entrati tutti (SC-124)', () => {
  const state = shopWithBalance(1_000_000), today = 33 * 1_440_000, clock = (hour: number, minute: number): number => today + (hour * 60 + minute) * 1_000
  const fridge = owned(state, ['fridge-single-door', 4, 2, S]), rack = owned(state, ['storage-rack-small', 15, 2, S])
  soldBefore(state, 'fresh-milk')
  toShelf(state, fridge, 1, 'fresh-milk', 1)
  toShelf(state, fridge, 2, 'butter', 1)
  // posto per dodici colli di riso, e per nient'altro
  toShelf(state, rack, 1, 'rice', 80)
  advance(state, today - 1_000)
  // il giorno 33 entrano 28,40 €
  receipt(state, [line('rice', 10, 284)])
  advance(state, clock(10, 0))
  const lately = (): readonly Notice[] => read<NoticesPage>(state, 'notices')!.notices
  must(state, { do: 'notice.read', notices: lately().filter(({ data }) => data.day !== 33).map(({ id }) => id) })
  advance(state, onTheWay(state, 40, [['rice', 140]]).arrives)
  must(state, { do: 'notice.read', notices: lately().filter(({ code }) => code === 'stockroom.full').map(({ id }) => id) })
  // tre clienti arrivano alla cassa, e nessuno li serve
  const till = owned(state, ['checkout-compact', 9, 9, E])
  toShelf(state, till, 1, 'paper-bags', 100)
  advance(state, clock(11, 21))
  for (const col of [10, 11, 12]) goToCheckout(state, customerAt(state, col, 9))
  advance(state, clock(11, 23))
  must(state, { do: 'notice.read', notices: lately().filter(({ code }) => code === 'checkout.unserved').map(({ id }) => id) })
  toDock(state, 2, 'fresh-milk', 24)
  moveUnits(state, { product: 'fresh-milk', units: 1, from: { at: 'onShelf', furniture: fridge, shelf: 1 }, to: { at: 'carried', person: state.people[0].id } })
  advance(state, clock(11, 24))
  // il frigo e la cassa di quella disegnata, qui, hanno un altro id
  const ids = new Map<unknown, Id>([[1_042, fridge], [1_007, till]])
  const expected = FAKE.notices.full.notices.map((one) => ({ ...(JSON.parse(JSON.stringify(one), (_, value: unknown) => ids.get(value) ?? value) as Notice), id: 0 }))
  assert.deepEqual(lately().map((one) => ({ ...one, id: 0 })), expected)
  const { bell } = read<BarPage>(state, 'bar')!
  assert.deepEqual({ ...bell, fresh: bell.fresh.map((one) => ({ ...one, id: 0 })) }, { ...FAKE.bar.full.bell, fresh: [expected[0]] })
})

test('la barra dice il minuto che si legge, non l’istante; e il giorno 57 è dell’anno 2 (SC-29, PA-52)', () => {
  const state = newShop(), bar = () => read(state, 'bar') as typeof FAKE.bar.full
  advance(state, state.now + 59_900)
  assert.deepEqual([bar().minute, bar().at], [7 * 60_000 + 59_000, 7 * 60_000 + 59_900])
  advance(state, 56 * 1_440_000)
  assert.deepEqual([bar().day, bar().year, bar().minute], [57, 2, 56 * 1_440_000])
  advance(state, 57 * 1_440_000 - 1)
  assert.deepEqual([bar().day, bar().year], [57, 2])
})

test('PA-23: la barra dice quale avatar si è scelto, uno o l’altro, e dopo dei giorni è ancora lui', () => {
  for (const avatar of [0, 1] as const) {
    const state = newShop({ avatar })
    assert.equal(read<BarPage>(state, 'bar')!.avatar, avatar)
    advance(state, 2 * 1_440_000)
    assert.equal(read<BarPage>(state, 'bar')!.avatar, avatar)
  }
})

test('l’elenco di «Costruisci»: gli otto arredi in vendita, in ordine di catalogo, e per ognuno quanto manca (SC-73, SC-74)', () => {
  const sale = (balance: number) => read<BuildPage>(shopWithBalance(balance), 'build')
  assert.deepEqual(still(sale(90_000)), still(sold(FAKE.build.full)))
  assert.deepEqual(still(sale(0)), still({ ...sold(FAKE.build.empty), lots: 7 }), 'nell’esempio i terreni sono già tutti comprati')
})

test('SO-15: il preventivo dice prezzo, saldo dopo, consegna, montaggio e dove va', () => {
  // lo stesso scaffale e lo stesso frigo degli esempi finti: 600 € e nessuna cassa, poi 900 €
  assert.deepEqual(still(read(shopWithBalance(60_000), 'build', 'wall-shelf-small')), still(FAKE.quote.full))
  assert.deepEqual(still(read(shopWithBalance(90_000), 'build', 'fridge-single-door')), still(FAKE.quote.empty))
  const goes = ['checkout-compact', 'gondola-small', 'storage-rack-small', 'cold-storage-rack'].map((model) => quoteOf(newShop(), model).goes)
  assert.deepEqual(goes, ['sales', 'sales', 'backGround', 'backGround'])
  const { delivery, building } = quoteOf(newShop(), 'cold-storage-rack')
  assert.deepEqual([delivery, building], [120_000, 30_000], 'da 900 €: due ore di consegna e mezz’ora di montaggio')
})

test('SO-15 e CO-E17: con 1.500 €, dopo una cassa restano 900 €; comprata quella, dopo la seconda ne restano 300, e per la terza i soldi non bastano', () => {
  const state = newShop(), till = () => quoteOf(state, 'checkout-compact')
  assert.deepEqual([till().after, till().can.buy], [90_000, null])
  must(state, { do: 'furniture.buy', model: 'checkout-compact', place: { ...lot(9, 9), facing: E }, cost: 60_000 })
  assert.deepEqual([till().after, till().can.buy], [30_000, null])
  must(state, { do: 'furniture.buy', model: 'checkout-compact', place: { ...lot(9, 7), facing: E }, cost: 60_000 })
  assert.deepEqual([till().after, till().can.buy, till().short], [null, { code: 'money.short', missing: 30_000 }, null])
})

test('SO-13 e SO-E8: dopo il settimo scaffale restano 450 €, che non bastano per una cassa; fino al sesto sì', () => {
  const state = newShop(), short: unknown[] = []
  for (let col = 2; col <= 8; col++) {
    const { after, short: lacking } = quoteOf(state, 'wall-shelf-small')
    short.push([after, lacking])
    buy(state, 'wall-shelf-small', col, 2)
  }
  assert.deepEqual(short, [[135_000, null], [120_000, null], [105_000, null], [90_000, null], [75_000, null], [60_000, null], [45_000, 'checkout']])
})

test('SO-13: con una cassa già pagata, anche se è in viaggio, si guarda la merce: serve il collo meno caro con il trasporto; e poi le buste', () => {
  // fra i sessantaquattro prodotti in vendita il collo meno caro: dodici bottiglie d'acqua a 0,25 €, più 2 € di trasporto
  const least = 12 * 25 + 200, shelf = getFurniture('wall-shelf-small').price
  assert.equal(transportFor(1), 200)
  assert.equal(transportFor(10), 650)
  const short = (balance: number, prepare: (state: State) => void = () => {}) => {
    const state = shopWithBalance(balance)
    prepare(state)
    return quoteOf(state, 'wall-shelf-small').short
  }
  for (const stage of ['ghost', 'parcel', 'ready'] as const) {
    const till = (state: State) => { put(state, ['checkout-compact', 9, 9, E], stage) }
    // con la merce che costa meno delle buste, appena basta per lei mancano quelle
    assert.deepEqual([short(shelf + 700, till), short(shelf + least, till), short(shelf + least - 1, till)], [null, 'bags', 'goods'], stage)
  }
  // della merce ce n'è, anche un pezzo solo e anche allo scarico: restano le buste, 5 € un collo più 2 € di trasporto (dec. 66)
  const stocked = (state: State) => { put(state, ['checkout-compact', 9, 9, E]); toDock(state, 0, 'rice', 1) }
  assert.deepEqual([short(shelf + 700, stocked), short(shelf + 699, stocked)], [null, 'bags'])
  assert.equal(short(shelf, (state) => { stocked(state); toDock(state, 1, 'paper-bags', 1) }), null, 'c’è tutto')
  assert.equal(short(shelf, (state) => { toShelf(state, put(state, ['checkout-compact', 9, 9, E]), 1, 'paper-bags', 100) }), 'goods', 'le buste non si vendono: di merce non ce n’è')
  assert.equal(short(shelf), 'checkout', 'senza cassa vale prima la sua riga')
  // comprando la prima cassa, la cassa c'è
  assert.equal(quoteOf(shopWithBalance(60_000), 'checkout-compact').short, 'goods')
  assert.equal(quoteOf(shopWithBalance(60_000 + 700), 'checkout-compact').short, null)
})

test('SO-13: l’avviso non vieta: si compra lo stesso', () => {
  const state = shopWithBalance(60_000)
  assert.equal(quoteOf(state, 'wall-shelf-small').short, 'checkout')
  buy(state, 'wall-shelf-small', 2, 2)
  assert.equal(state.money.balance, 45_000)
})

test('di ciò che non si può comprare non c’è un preventivo', () => {
  for (const of of ['parking-space', 'sidewalk', 'checkout-belt-short', 'rice', 'nessuno', 7]) assert.equal(read(newShop(), 'build', of), null, String(of))
})

test('la scheda di una sagoma e del suo pacco: «Arriva tra 02.00», poi i minuti di montaggio (CO-57, SC-59)', () => {
  const state = newShop()
  put(state, ['wall-shelf-small', 2, 2, S])
  const shelf = buy(state, 'wall-shelf-small', 3, 2), card = () => read<ThingPage>(state, 'furniture', shelf)
  assert.deepEqual(still(card()), still(FAKE.parcel.empty), 'appena pagata, come l’esempio finto')
  advance(state, state.now + 100)
  assert.deepEqual(card()!.says, { code: 'parcel.onTheWay', left: 3_600_000 / 60 }, 'un minuto cominciato conta intero')
  pass(state, 59.8)
  assert.deepEqual(card()!.says, { code: 'parcel.onTheWay', left: 1_000 })
  pass(state, 0.1)
  assert.deepEqual([card()!.page, card()!.says, card()!.can.sell], ['parcel', { code: 'parcel.toBuild', left: 15_000 }, null])
})

test('la scheda di un pacco: «Monta» manda il proprietario, e finché se ne occupa lui al suo posto c’è la riga che lo dice (SC-57, SC-58)', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 5, 5, S], 'parcel'), card = () => read<ParcelPage>(state, 'furniture', shelf)!
  const lines = () => { const { says, coming, can } = card(); return [says, coming, can.build] }
  const left = (minutes: number) => ({ code: 'parcel.toBuild', left: minutes * 1_000 }), hidden = { code: 'impossible' }
  assert.deepEqual(lines(), [left(15), false, null])
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: shelf } })
  assert.deepEqual(lines(), [left(15), true, hidden], 'ci sta andando')
  // undici caselle: 4,4 minuti; poi comincia, e i minuti che restano calano uno alla volta
  pass(state, 4.4)
  assert.deepEqual(lines(), [left(15), true, hidden])
  advance(state, state.now + 1)
  assert.deepEqual(lines(), [left(15), true, hidden], 'un minuto cominciato conta intero')
  pass(state, 0.999)
  assert.deepEqual(lines(), [left(14), true, hidden])
  pass(state, 5.5)
  must(state, { do: 'owner.stop' })
  assert.deepEqual(lines(), [left(9), false, null], 'ne restano 8 e mezzo, e si può riprendere')
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: shelf } })
  pass(state, 8.5)
  assert.equal(read<ThingPage>(state, 'furniture', shelf)!.page, 'furniture', 'la scheda cambia da sola quando è montato')
  // una sagoma non si monta: il pulsante non c'è
  const ghost = buy(state, 'wall-shelf-small', 9, 2)
  assert.deepEqual(read<ParcelPage>(state, 'furniture', ghost)!.can.build, hidden)
})

test('se al pacco non si arriva, «Monta» è spento e dice perché, con le parole del comando (SC-10, PA-38)', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 2, 2, S], 'parcel')
  put(state, ['wall-shelf-small', 3, 2, S])
  put(state, ['wall-shelf-small', 2, 3, E])
  assert.deepEqual(read<ParcelPage>(state, 'furniture', shelf)!.can.build, { code: 'walk.noWay' })
})

test('la scheda del proprietario: che cosa fa, che cosa ha in mano, e «Fermati» solo se c’è qualcosa da fermare (SC-59)', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 5, 5, S], 'parcel'), second = put(state, ['wall-shelf-small', 8, 5, S], 'parcel')
  const card = () => read<OwnerPage>(state, 'owner')!, build = (furniture: Id) => ({ do: 'owner.work', work: { kind: 'build', furniture } }) as const
  assert.deepEqual(still(card()), still(FAKE.owner.empty))
  must(state, go(11, 5))
  assert.deepEqual([card().says, card().can.stop], [{ code: 'owner.going' }, null])
  must(state, { do: 'owner.stop' })
  assert.deepEqual(still(card()), still(FAKE.owner.empty), 'finisce il passo, ma non va più da nessuna parte')
  must(state, build(second))
  const { number } = getById(state.furniture, second, 'l’arredo')
  assert.deepEqual([card().says, card().can.stop], [{ code: 'owner.build', furniture: { id: second, model: 'wall-shelf-small', number } }, null], 'mentre ci va')
  pass(state, 8)
  assert.equal(card().says.code, 'owner.build', 'e mentre lavora')
  pass(state, 60)
  assert.deepEqual([card().says, card().can.stop], [{ code: 'owner.idle' }, { code: 'impossible' }])
  toHand(state, 'spaghetti', 20)
  assert.deepEqual(card().holds, [{ product: 'spaghetti', units: 20 }])
  // e «Fermati» fa davvero smettere
  must(state, build(shelf))
  pass(state, 5)
  must(state, { do: 'owner.stop' })
  assert.deepEqual([card().says.code, state.tasks], ['owner.idle', []])
})

/** Il frigo disegnato in SC-60, con la sua merce. */
function drawnFridge(state: State): Id {
  const fridge = owned(state, ['fridge-double-door', 4, 2, S]), piece = getById(state.furniture, fridge, 'l’arredo')
  const goods: readonly (readonly [CatalogId, number])[] = [
    ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 3], ['fresh-milk', 0], ['yogurt', 14], ['yogurt', 20], ['butter', 0], ['mozzarella', 6], ['cream', 20],
  ]
  goods.forEach(([product, units], index) => {
    if (units > 0) toShelf(state, fridge, index + 1, product, units)
    piece.shelves[index].label = product
  })
  return fridge
}
test('la scheda del frigo disegnato in SC-60, con la merce contata pezzo per pezzo (SC-56, SQ-156)', () => {
  const state = newShop(), fridge = drawnFridge(state)
  // senza un deposito al freddo tutta questa merce non troverebbe posto, e «Vendi» sarebbe spento
  assert.deepEqual(read<ThingPage>(state, 'furniture', fridge)!.can.sell, { code: 'sell.noRoom', units: 4 })
  owned(state, ['cold-storage-rack', 15, 2, S])
  const page = read<FurniturePage>(state, 'furniture', fridge)!, { shelves, ...rest } = { ...FAKE.furniture.full, can: { move: null, sell: null, replace: HIDDEN } }
  assert.deepEqual(withoutCan(page.shelves), withoutCan(shelves))
  assert.deepEqual(still({ ...page, shelves: [] }), still({ ...rest, coming: false, shelves: [] }))
  // con del latte e del burro allo scarico, che non contano come esposti, i pulsanti «Rifornisci» sono quelli dell'esempio
  toDock(state, 4, 'fresh-milk', 24)
  toDock(state, 5, 'butter', 3)
  const { says, shelves: now } = read<FurniturePage>(state, 'furniture', fridge)!
  assert.deepEqual([says, now.map(({ can }) => can.restock)], [{ code: 'product.missing', product: 'butter' }, shelves.map(({ can }) => can.restock)])
  // mentre il proprietario porta il burro c'è la riga che lo dice, e la scheda è quella disegnata
  must(state, restock(fridge, 8))
  assert.deepEqual(still({ ...read<FurniturePage>(state, 'furniture', fridge)!, shelves: [] }), still({ ...rest, shelves: [] }))
  must(state, { do: 'owner.stop' })
  // un pezzo di burro da un'altra parte in sala conta
  toShelf(state, owned(state, ['fridge-single-door', 8, 2, S]), 1, 'butter', 1)
  assert.deepEqual(read<FurniturePage>(state, 'furniture', fridge)!.says, { code: 'nothing.missing' })
})

test('la scheda di un frigo appena montato dice che è tutto libero; un ripiano può tenere ancora il prodotto di prima (ME-50)', () => {
  const state = newShop(), fridge = owned(state, ['fridge-double-door', 4, 2, S]), card = () => read<FurniturePage>(state, 'furniture', fridge)!
  assert.deepEqual([card().says, withoutCan(card().shelves)], [FAKE.furniture.empty.says, withoutCan(FAKE.furniture.empty.shelves)])
  toShelf(state, fridge, 1, 'butter', 5)
  assert.deepEqual(card().says, { code: 'nothing.missing' }, 'gli altri ripiani sono liberi, ma uno un prodotto ce l’ha')
  const [shelf] = getById(state.furniture, fridge, 'l’arredo').shelves
  shelf.label = 'yogurt'
  assert.deepEqual([card().shelves[0].product, card().shelves[0].label, card().shelves[0].holds, card().says], ['butter', 'yogurt', 25, { code: 'product.missing', product: 'yogurt' }])
  shelf.label = null
  assert.deepEqual([card().shelves[0].product, card().shelves[0].label, card().says.code], ['butter', null, 'shelves.free'])
})

test('la scheda di un arredo da deposito: i moduli, assegnati o liberi, e se c’è ancora posto (SC-59, ME-39)', () => {
  const state = newShop(), rack = owned(state, ['storage-rack-small', 15, 2, S]), piece = getById(state.furniture, rack, 'l’arredo')
  const card = () => read<FurniturePage>(state, 'furniture', rack)!
  assert.deepEqual([card().says, withoutCan(card().shelves)], [FAKE.modules.empty.says, withoutCan(FAKE.modules.empty.shelves)])
  toShelf(state, rack, 1, 'spaghetti', 100)
  toShelf(state, rack, 2, 'rice', 40)
  piece.shelves[0].label = 'spaghetti'
  assert.deepEqual([card().says, withoutCan(card().shelves)], [FAKE.modules.full.says, withoutCan(FAKE.modules.full.shelves)])
  toShelf(state, rack, 2, 'rice', 60)
  assert.deepEqual(card().says, { code: 'modules.full' })
  // un modulo assegnato e vuoto non è un prodotto che manca in sala
  must(state, { do: 'furniture.sell', furniture: owned(state, ['wall-shelf-small', 5, 5, N]), value: 4_500 })
  const other = owned(state, ['storage-rack-small', 17, 2, S])
  getById(state.furniture, other, 'l’arredo').shelves[0].label = 'butter'
  assert.deepEqual(read<FurniturePage>(state, 'furniture', other)!.shelves[0].missing, false)
})

test('«Vendi» e «Sposta» dicono lo stesso motivo del comando; ciò che c’è sul piazzale non li ha (SC-10, SC-54)', () => {
  const state = newShop(), till = owned(state, ['checkout-compact', 9, 9, E])
  openNow(state)
  const { can, says } = read<ThingPage>(state, 'furniture', till)!
  assert.deepEqual([can, says], [{ serve: null, move: null, sell: { code: 'sell.lastCheckout' }, replace: HIDDEN }, { code: 'bags.missing' }])
  const parking = state.furniture.find(({ model }) => model === 'parking-space')!
  assert.deepEqual(read<ThingPage>(state, 'furniture', parking.id)!.can, { move: HIDDEN, sell: HIDDEN, replace: HIDDEN })
})

test('una scheda di una cosa che non c’è più risponde `null`; una pagina che non esiste si ferma', () => {
  const state = newShop(), shelf = owned(state, ['wall-shelf-small', 5, 5, S])
  must(state, { do: 'furniture.sell', furniture: shelf, value: 4_500 })
  assert.equal(read(state, 'furniture', shelf), null)
  assert.equal(read(state, 'furniture'), null)
  assert.throws(() => read(state, 'nessuna'), /«nessuna» non c'è/)
})

test('SC-57: «Ci stai già portando la merce»: solo se il lavoro comprende un ripiano di quel prodotto, e la merce c’è', () => {
  const state = newShop(), [one, two, till, other] = ([['fridge-double-door', 4, 2, S], ['fridge-single-door', 8, 2, S], ['checkout-compact', 9, 9, E], ['checkout-compact', 9, 6, E]] as const).map((piece) => owned(state, piece))
  const coming = () => [one, two, till, other].map((id) => read<FurniturePage>(state, 'furniture', id)!.coming)
  label(state, one, 'fresh-milk', 'yogurt')
  label(state, two, 'fresh-milk', 'butter')
  toDock(state, 0, 'fresh-milk', 24)
  toDock(state, 1, 'paper-bags', 100)
  toDock(state, 2, 'yogurt', 1)
  assert.deepEqual(coming(), [false, false, false, false])
  // il latte va solo nel primo frigo, anche se il secondo ha un ripiano di latte
  must(state, restock(one, 1))
  assert.deepEqual(coming(), [true, false, false, false])
  instead(state, restockProduct('fresh-milk'))
  assert.deepEqual(coming(), [true, true, false, false])
  // le buste di una cassa non sono quelle dell'altra (ME-112)
  // finché aspetta non le sta portando nessuno (PA-129)
  must(state, restock(other, 1))
  assert.deepEqual(coming(), [true, true, false, false])
  doNow(state)
  assert.deepEqual(coming(), [false, false, false, true])
  // di tutto il secondo frigo il burro non c'è; se il latte è rimasto in mano a chi si è fermato, non lo sta portando nessuno
  instead(state, restock(two, 1, 2))
  pass(state, 6)
  assert.deepEqual([inHand(state), coming()], [['8 fresh-milk d0'], [false, true, false, false]])
  must(state, assign(two, [1], 'butter'))
  assert.deepEqual(coming(), [true, false, false, false], 'il burro non c’è: il latte va nell’altro frigo, che ha un ripiano suo (ME-66)')
  must(state, { do: 'owner.stop' })
  assert.deepEqual([inHand(state), coming()], [['8 fresh-milk d0'], [false, false, false, false]])
})

test('la scheda del proprietario che rifornisce dice che cosa sta portando adesso, e dove: sul ripiano, in magazzino, o al suo posto (SC-59)', () => {
  const state = newShop(), fridge = owned(state, ['fridge-double-door', 4, 2, S]), rice = owned(state, ['wall-shelf-small', 8, 2, S])
  owned(state, ['cold-storage-rack', 17, 2, S])
  toShelf(state, fridge, 1, 'butter', 10)
  label(state, fridge, 'yogurt')
  label(state, rice, 'rice')
  toDock(state, 0, 'yogurt', 20)
  toDock(state, 1, 'rice', 10)
  const card = () => { const { says, holds, can } = read<OwnerPage>(state, 'owner')!; return [says.code, 'product' in says ? says.product : null, holds, can.stop] }
  const until = (isSo: () => boolean): void => { while (!isSo()) pass(state, 0.1) }
  must(state, restock(fridge, 1))
  // prima toglie il burro di prima (ME-50), e poi porta lo yogurt
  assert.deepEqual(card(), ['owner.takeBack', 'butter', [], null])
  until(() => inHand(state).length > 0)
  assert.deepEqual(card(), ['owner.takeBack', 'butter', [{ product: 'butter', units: 10 }], null])
  until(() => inHand(state).length === 0)
  assert.deepEqual(card(), ['owner.restock', 'yogurt', [], null])
  until(() => inHand(state).length > 0)
  assert.deepEqual(card(), ['owner.restock', 'yogurt', [{ product: 'yogurt', units: 20 }], null])
  // con lo yogurt in mano gli si chiede il riso: prima lo rimette dov'era (ME-65)
  must(state, restock(rice, 1))
  doNow(state)
  assert.deepEqual(card(), ['owner.putBack', 'yogurt', [{ product: 'yogurt', units: 20 }], null])
  until(() => inHand(state).length === 0)
  assert.deepEqual(card(), ['owner.restock', 'rice', [], null])
  // ciò che ha preso da due posti è un mucchio solo
  must(state, { do: 'owner.stop' })
  toDock(state, 2, 'rice', 3)
  must(state, restock(rice, 1))
  until(() => inHand(state).length > 1)
  assert.deepEqual([inHand(state).length, card()[2]], [2, [{ product: 'rice', units: 10 }]])
})

test('la scheda del proprietario con della merce in mano: «Rimetti a posto» c’è finché non la sta già riportando, e se non ci arriva dice perché (SC-59, ME-65)', () => {
  const state = newShop(), shelf = owned(state, ['wall-shelf-small', 2, 2, S]), no = { code: 'impossible' }
  owned(state, ['storage-rack-small', 15, 2, S])
  label(state, shelf, 'rice')
  toDock(state, 0, 'rice', 10)
  const card = () => { const { says, can } = read<OwnerPage>(state, 'owner')!; return [says, can] }
  const until = (isSo: () => boolean): void => { while (!isSo()) pass(state, 0.1) }
  must(state, restock(shelf, 1))
  assert.deepEqual(card(), [{ code: 'owner.restock', product: 'rice' }, { stop: null, putBack: no }], 'non ha ancora niente in mano')
  until(() => inHand(state).length > 0)
  assert.deepEqual(card(), [{ code: 'owner.restock', product: 'rice' }, { stop: null, putBack: null }])
  must(state, { do: 'owner.stop' })
  assert.deepEqual(card(), [{ code: 'owner.idle' }, { stop: no, putBack: null }])
  must(state, work({ kind: 'putBack' }))
  assert.deepEqual(card(), [{ code: 'owner.putBack', product: 'rice' }, { stop: null, putBack: no }])
  until(() => inHand(state).length === 0)
  assert.deepEqual(card(), [{ code: 'owner.idle' }, { stop: no, putBack: no }])
  // «Porta in magazzino» si legge così anche mentre va a prendere il collo
  must(state, work({ kind: 'store' }))
  assert.deepEqual(card(), [{ code: 'owner.store', product: 'rice' }, { stop: null, putBack: no }])
  until(() => inHand(state).length > 0)
  assert.deepEqual(card(), [{ code: 'owner.store', product: 'rice' }, { stop: null, putBack: null }])
  // chiuso in un angolo fra quattro scaffali, allo scarico non ci torna (PA-38)
  must(state, { do: 'owner.stop' })
  for (const [col, row, facing] of [[13, 9, W], [12, 10, N], [13, 11, W], [12, 11, N]] as const) put(state, ['wall-shelf-small', col, row, facing])
  standAt(state, 13, 10)
  assert.deepEqual(card(), [{ code: 'owner.idle' }, { stop: no, putBack: { code: 'walk.noWay' } }])
})

const saleOf = (state: State, id: Id): SalePage => read<SalePage>(state, 'sale', id)!
const sell = (furniture: Id, value: number) => ({ do: 'furniture.sell', furniture, value }) as const

test('CO-71: la conferma di «Vendi» dice quanto torna, dove va la merce e quali prodotti restano senza un ripiano; e poi va proprio così (SC-62)', () => {
  const state = newShop(), fridge = drawnFridge(state), cold = owned(state, ['cold-storage-rack', 15, 2, S])
  const page = saleOf(state, fridge)
  assert.deepEqual(still(page), still(FAKE.sale.full))
  // con un altro frigo per il burro, e per i suoi moduli: il burro il ripiano ce l'ha ancora; lo yogurt, che ha solo un modulo, no
  const other = owned(state, ['fridge-single-door', 8, 2, S])
  must(state, assign(other, [3], 'butter'))
  must(state, assign(cold, [2], 'yogurt'))
  assert.deepEqual([saleOf(state, fridge).withoutShelf, saleOf(state, fridge).last], [['fresh-milk', 'yogurt', 'mozzarella', 'cream'], null])
  must(state, sell(fridge, page.value))
  assert.deepEqual([onShelves(state, cold), atDock(state).slice(0, 3)], [[['fresh-milk', 27], ['yogurt', 34]], [['mozzarella', 6], ['cream', 16], ['cream', 4]]])
  assert.deepEqual([state.money.balance, read(state, 'sale', fridge)], [150_000 + 37_500, null])
  // «Ti tornano 45 €»: uno scaffale vuoto, e in sala ce ne sono altri
  owned(state, ['wall-shelf-small', 2, 6, S])
  assert.deepEqual(still(saleOf(state, owned(state, ['wall-shelf-small', 3, 6, S]))), still(FAKE.sale.empty))
})

test('chi resta senza un posto: un prodotto una volta sola, anche se il cartellino non c’è più; in un modulo libero invece non ci stava di diritto (CO-71)', () => {
  const state = newShop(), gondola = owned(state, ['gondola-small', 5, 5, S]), rack = owned(state, ['storage-rack-small', 15, 2, S]), till = owned(state, ['checkout-compact', 9, 9, E])
  const lost = (id: Id): unknown => saleOf(state, id).withoutShelf
  toShelf(state, gondola, 1, 'rice', 4)
  toShelf(state, gondola, 2, 'rice', 4)
  assert.deepEqual(lost(gondola), ['rice'])
  must(state, assign(gondola, [1], null))
  must(state, assign(gondola, [2], 'penne'))
  assert.deepEqual(lost(gondola), ['rice', 'penne'], 'il riso del primo ripiano si sta ancora vendendo')
  toShelf(state, rack, 1, 'flour', 12)
  must(state, assign(rack, [2], 'paper-bags'))
  assert.deepEqual([lost(rack), lost(till)], [['paper-bags'], []], 'le buste perdono il loro modulo; quelle di una cassa stanno anche nelle altre')
  must(state, assign(owned(state, ['storage-rack-small', 17, 2, S]), [1], 'paper-bags'))
  assert.deepEqual(lost(rack), [])
})

test('quanto torna: il 30%, l’80% per ciò che sta sul piazzale, e niente se c’era dall’inizio (CO-35, CO-70, SC-62)', () => {
  const state = newShop(), parking = state.furniture.find(({ model }) => model === 'parking-space')!, back = (id: Id) => { const { value, percent, can } = saleOf(state, id); return [value, percent, can.sell] }
  assert.deepEqual([back(owned(state, ['wall-shelf-small', 5, 5, S])), back(parking.id)], [[4_500, 30, null], [0, 0, { code: 'impossible' }]])
  parking.paid = getFurniture('parking-space').price
  assert.deepEqual(back(parking.id).slice(0, 2), [40_000, 80])
})

test('se non c’è posto per tutto «Vendi» è spento, e si legge dove va ciò che ci sta; i pezzi che qualcuno ha già in mano non si contano (CO-72, CO-73)', () => {
  const state = newShop(), fridge = owned(state, ['fridge-single-door', 5, 2, S])
  for (const shelf of [1, 2, 3, 4]) toShelf(state, fridge, shelf, 'fresh-milk', 8)
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'rice', 1)
  const says = () => { const { goods, can } = saleOf(state, fridge); return [goods, can.sell] }
  assert.deepEqual(says(), [[{ product: 'fresh-milk', stockroom: 0, dock: 24 }], { code: 'sell.noRoom', units: 8 }])
  toDock(state, 5, 'rice', 1)
  assert.deepEqual(says(), [[], { code: 'sell.noRoom', units: 32 }])
  owned(state, ['cold-storage-rack', 15, 2, S])
  assert.deepEqual(says(), [[{ product: 'fresh-milk', stockroom: 32, dock: 0 }], null])
  standAt(state, 5, 3)
  must(state, takeBack(fridge, 1, 2, 3, 4))
  while (inHand(state).length === 0) pass(state, 0.1)
  assert.deepEqual(says(), [[{ product: 'fresh-milk', stockroom: 8, dock: 0 }], null], 'il proprietario ne ha in mano un collo')
})

test('CO-75: se è l’unica cassa pronta, o l’unico arredo pronto che espone, la conferma lo dice; e si può vendere lo stesso', () => {
  const state = newShop(), last = (...ids: readonly Id[]) => ids.map((id) => saleOf(state, id).last)
  // non contano quelli in viaggio o da montare, né un deposito, né una cassa per uno scaffale
  const others = [put(state, ['checkout-compact', 9, 6, E], 'parcel'), put(state, ['wall-shelf-small', 6, 2, S], 'ghost'), owned(state, ['storage-rack-small', 15, 2, S])]
  assert.deepEqual(last(...others), [null, null, null])
  const till = owned(state, ['checkout-compact', 9, 9, E]), shelf = owned(state, ['wall-shelf-small', 5, 2, S])
  assert.deepEqual(last(till, shelf, ...others), ['checkout', 'shelf', null, null, null])
  const second = [owned(state, ['checkout-compact', 9, 3, E]), owned(state, ['fridge-single-door', 2, 2, S])]
  assert.deepEqual(last(till, shelf, ...second), [null, null, null, null])
  for (const id of [...second, till, shelf]) must(state, sell(id, saleOf(state, id).value))
  assert.ok([till, shelf].every((id) => state.furniture.every((piece) => piece.id !== id)))
})
