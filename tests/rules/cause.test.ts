// Chi esce senza comprare, o vede un prezzo che non gli va (CL-51, CL-55, CL-62, CL-64, CL-98, CL-99): che cosa resta scritto, e come si
// legge nel conto del giorno. Le liste sono scritte a mano, a negozio chiuso: così non entra nessun altro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, readPage, type State } from '../../src/rules'
import { mostFor } from '../../src/rules/money/accept'
import { gaveUp } from '../../src/rules/money/days'
import { withMoments } from '../../src/rules/saves/from-2-to-3-moments'
import type { Plain } from '../../src/rules/saves/plain'
import type { PersonState } from '../../src/rules/state'
import type { CatalogId, Cents, Id } from '../../src/shared/basics'
import type { AccountPage, Cause } from '../../src/shared/pages/account'
import type { ProductPage } from '../../src/shared/pages/product'
import { restock, work } from './errands'
import { S, put } from './placing'
import { go, must, pass, sound } from './shop'
import { toDock, toShelf } from './stock'
import { gone, sala, shopper } from './visits'

const DAY = 1_440_000
const price = (state: State, product: CatalogId, cents: Cents): number => must(state, { do: 'price.set', product, price: cents })
const pageOf = (state: State, day?: number): AccountPage => readPage(state, day === undefined ? { page: 'account' } : { page: 'account', of: day }) as AccountPage
const causes = (state: State, day?: number): readonly Cause[] => pageOf(state, day).causes
/** Il prodotto di cui parla una causa: di un prezzo troppo alto lo dice solo l'ultimo caso (CL-98). */
const aboutOf = (one: Cause): CatalogId | undefined => (one.cause === 'missing' ? one.product : one.moment?.product)
const wentOf = ({ visit }: PersonState): readonly (string | null)[] => visit!.list.map(({ went }) => went)
/** Fino a quanto pagherebbe quel cliente. */
const most = (state: State, { visit }: PersonState, product: CatalogId): Cents => mostFor(state, visit!, product)
/** La cassa della sala, con le buste, e il proprietario che ci va a servire. */
function openTill(state: State): Id {
  const till = state.furniture.find(({ model }) => model === 'checkout-compact')!.id
  toShelf(state, till, 1, 'paper-bags', 20)
  must(state, work({ kind: 'serve', station: till }))
  return till
}

test('CL-51: oltre quanto accetta di pagare fa come se mancasse, ma la causa è il prezzo; al centesimo giusto compra', () => {
  const { state } = sala([4, 'rice', 5]), one = shopper(state, ['rice'], [4, 3]), limit = most(state, one, 'rice')
  price(state, 'rice', limit + 1)
  pass(state, 0.9)
  assert.deepEqual(wentOf(one), [null], 'accorgersene dura un minuto, come per ciò che manca')
  pass(state, 0.1)
  assert.deepEqual([wentOf(one), one.goods, one.visit!.leaving], [['price'], [], true])
  assert.deepEqual(causes(state).map((one) => [one.cause, aboutOf(one), one.customers]), [['price', 'rice', 1]])

  const other = sala([4, 'rice', 5]), two = shopper(other.state, ['rice'], [4, 3])
  price(other.state, 'rice', most(other.state, two, 'rice'))
  pass(other.state, 1.5)
  assert.deepEqual([wentOf(two), causes(other.state)], [['taken'], []])
})

test('CL-51: chi trova troppo caro un articolo prende e paga il resto, e non è una rinuncia', () => {
  const { state } = sala([4, 'rice', 5], [6, 'salt', 5]), one = shopper(state, ['rice', 'salt'], [4, 3])
  price(state, 'rice', most(state, one, 'rice') + 1)
  pass(state, 5)
  assert.deepEqual([wentOf(one), one.visit!.taken, one.visit!.leaving, causes(state)], [['price', 'taken'], [{ product: 'salt', units: 1, price: 90 }], false, []])
})

test('CL-55: una vendita persa vale tutta la lista ai prezzi di adesso, per ognuno che rinuncia; e non tocca né il saldo né l’utile', () => {
  const { state } = sala([4, 'rice', 0], [6, 'salt', 0]), { balance } = state.money
  price(state, 'salt', 75)
  shopper(state, ['rice', 'salt'], [4, 3])
  const two = shopper(state, ['rice'], [4, 5])
  Object.assign(two.visit!.list[0], { units: 2 })
  pass(state, 12)
  // il primo cercava riso e sale, 3,00 + 0,75 €; il secondo due pacchi di riso, 6,00 €
  assert.deepEqual(causes(state).map((one) => [one.cause, aboutOf(one), one.customers, one.lost]), [['missing', 'rice', 2, 975]])
  assert.deepEqual([state.money.balance, pageOf(state).rows.map(({ amount }) => amount), state.money.days[0].profit], [balance, [0, 0, 0, 0, 0], { income: 0, goods: 0, bags: 0, transport: 0 }])

  // chi esce per un prezzo: quello che ha visto, non quello che avrebbe pagato
  const dear = sala([4, 'rice', 5]), three = shopper(dear.state, ['rice'], [4, 3])
  price(dear.state, 'rice', most(dear.state, three, 'rice') + 1)
  pass(dear.state, 2)
  assert.deepEqual(causes(dear.state).map(({ lost }) => lost), [most(dear.state, three, 'rice') + 1])
})

test('CL-62: ciò che un cliente ha preso ha lasciato il ripiano, ma si incassa solo alla cassa', () => {
  const { state } = sala([4, 'rice', 5]), one = shopper(state, ['rice'], [4, 3]), { balance } = state.money
  const places = (): readonly unknown[] => { const { shelves, withCustomers, soldToday } = readPage(state, { page: 'product', of: 'rice' }) as ProductPage; return [shelves[0].units, withCustomers, soldToday] }
  const money = (): readonly number[] => [state.money.balance - balance, pageOf(state).rows[0].amount, pageOf(state).receipts]
  assert.deepEqual([places(), money()], [[5, 0, 0], [0, 0, 0]])
  pass(state, 10)
  assert.deepEqual([places(), money()], [[4, 1, 0], [0, 0, 0]], 'in fila, e nessuno lo serve')
  openTill(state)
  while (state.money.rows.length === 0) pass(state, 0.1)
  assert.deepEqual([places(), money(), one.goods], [[4, 0, 1], [300, 300, 1], []])
})

test('CL-64: paga il prezzo che ha visto quando ha preso il pezzo, anche se prima della cassa cambia', () => {
  const { state } = sala([4, 'rice', 5]), one = shopper(state, ['rice'], [4, 3])
  price(state, 'rice', 280)
  pass(state, 1)
  // ha già allungato la mano: il prezzo l'ha visto
  price(state, 'rice', 450)
  pass(state, 1)
  assert.deepEqual(one.visit!.taken, [{ product: 'rice', units: 1, price: 280 }])
  price(state, 'rice', 150)
  openTill(state)
  while (state.money.rows.length === 0) pass(state, 0.1)
  assert.deepEqual([state.money.rows[0].amount, state.money.rows[0].lines[0]], [280, { product: 'rice', units: 1, price: 280 }])
})

test('CL-98: ogni causa apre il posto in cui si sistema: il ripiano vuoto, la scheda di chi non ha un ripiano, o il prezzo', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 0], [6, 'salt', 5]), dear = shopper(state, ['salt'], [6, 3])
  price(state, 'salt', most(state, dear, 'salt') + 1)
  shopper(state, ['rice'], [4, 3])
  // la pasta fresca non ha un ripiano: se non ce l'ha niente di ciò che cercava, nella fase 1 è un prodotto mancante come gli altri
  shopper(state, ['fresh-pasta'], [3, 6])
  pass(state, 5)
  const seen = causes(state).map((one) => [`${one.cause} ${aboutOf(one)}`, one.goTo]).toSorted(([a], [b]) => (String(a) < String(b) ? -1 : 1))
  assert.deepEqual(seen, [
    ['missing fresh-pasta', { page: { page: 'product', of: 'fresh-pasta' } }], ['missing rice', { furniture: rice }], ['price salt', { page: { page: 'prices', of: 'salt' } }],
  ])
  // la scheda che si apre dice «Non ha un ripiano in sala»: è quella di un prodotto senza ripiani
  assert.deepEqual((readPage(state, { page: 'product', of: 'fresh-pasta' }) as ProductPage).shelves, [])
})

test('CL-99: di un prodotto che manca resta com’era il negozio: il ripiano che ha guardato, i pezzi con cui riempirlo, e che cosa faceva il proprietario', () => {
  const { state, ids: [, near] } = sala([10, 'rice', 0], [4, 'rice', 0]), rack = put(state, ['storage-rack-small', 16, 2, S])
  toShelf(state, rack, 1, 'rice', 20)
  toDock(state, 0, 'rice', 10)
  toDock(state, 3, 'salt', 10)
  must(state, go(3, 9))
  shopper(state, ['rice'], [4, 3])
  pass(state, 1)
  const at = state.now, furniture = { id: near, model: 'wall-shelf-small', number: 2 }
  const photo = { at, shelf: { furniture, shelf: 1 }, inStockroom: 20, atDock: 10, owner: { code: 'owner.going' } }
  assert.deepEqual(causes(state)[0].moment, photo)
  // dopo lo si riempie, e la fotografia non cambia
  must(state, restock(near, 1))
  pass(state, 40)
  assert.deepEqual(causes(state)[0].moment, photo)

  // di uno che non ha un ripiano non c'è niente da guardare; e il proprietario serve alla cassa
  must(state, { do: 'owner.stop' })
  const till = openTill(state)
  shopper(state, ['sugar'], [4, 5])
  pass(state, 1)
  assert.deepEqual(causes(state).find((one) => aboutOf(one) === 'sugar')?.moment,
    { at: state.now, shelf: null, inStockroom: 0, atDock: 0, owner: { code: 'owner.serve', furniture: { id: till, model: 'checkout-compact', number: 1 } } })
})

test('CL-99: di un prezzo restano quanto costava e quanto avrebbe pagato, anche se intanto cambia', () => {
  const { state } = sala([4, 'rice', 5]), one = shopper(state, ['rice'], [4, 3]), limit = most(state, one, 'rice')
  price(state, 'rice', limit + 40)
  pass(state, 0.5)
  price(state, 'rice', 100)
  pass(state, 0.5)
  assert.deepEqual(causes(state)[0].moment, { product: 'rice', at: state.now, price: limit + 40, most: limit })

  // e di chi ne ha fatto a meno: il consigliato, che per lui era già troppo (CL-149)
  const without = sala([4, 'rice', 5]), two = shopper(without.state, ['rice'], [4, 3], false)
  pass(without.state, 1)
  assert.deepEqual(causes(without.state)[0].moment, { product: 'rice', at: without.state.now, price: 300, most: most(without.state, two, 'rice') })
})

test('CL-99: la fotografia è di quando si è accorto dell’articolo che conta, il più in alto nella lista, non di quando esce', () => {
  // il riso è il più vicino, e il sale è il primo della lista; poi il contrario
  for (const [list, first] of [[['salt', 'rice'], 'salt'], [['rice', 'salt'], 'rice']] as const) {
    const { state, ids } = sala([4, 'rice', 0], [10, 'salt', 0]), one = shopper(state, list, [4, 3]), noticed = new Map<string, number>()
    while (!one.visit!.leaving) {
      advance(state, state.now + 100)
      for (const { product, went } of one.visit!.list) if (went && !noticed.has(product)) noticed.set(product, state.now)
    }
    sound(state)
    assert.ok(noticed.get('rice')! < noticed.get('salt')!)
    const [why] = causes(state)
    assert.ok(why.cause === 'missing' && why.moment)
    const { product, moment } = why
    assert.deepEqual([product, moment.at, moment.shelf?.furniture.id], [first, noticed.get(first), ids[first === 'rice' ? 0 : 1]])
  }
})

test('CL-99: di ogni causa resta la fotografia dell’ultimo, per i sette giorni finiti prima di oggi; quanti erano e quanto valevano resta per sempre', () => {
  const { state } = sala([4, 'rice', 5])
  const leaves = (at: number): void => gaveUp(state, { cause: 'price', product: 'rice', lost: 400, moment: { at, price: 400, most: 350 } })
  leaves(1_000)
  leaves(2_000)
  gone(state, 'missing', 'rice')
  assert.deepEqual(causes(state).map(({ cause, customers, lost, moment }) => [cause, customers, lost, moment?.at ?? null]), [['price', 2, 800, 2_000], ['missing', 1, 100, null]])
  // il giorno 8 il primo è ancora fra i sette, il 9 non più
  advance(state, 7 * DAY)
  assert.equal(causes(state, 1)[0].moment?.at, 2_000)
  leaves(3_000)
  advance(state, 8 * DAY)
  assert.deepEqual(causes(state, 1).map(({ customers, lost, moment }) => [customers, lost, moment]), [[2, 800, null], [1, 100, null]])
  assert.equal(causes(state, 8)[0].moment?.at, 3_000)
  sound(state)
})

test('salvataggi, 3: in una partita del formato 2 non si sa quanto valevano le liste, e si resta senza saperlo finché quel giorno è di prima (CL-55, CL-99)', () => {
  const { state } = sala([4, 'rice', 0]), miss = { kind: 'miss', product: 'rice', went: 'missing', place: null }
  const old = {
    money: { days: [{ day: 1, causes: [{ cause: 'missing', product: 'rice', customers: 3 }] }, { day: 2, causes: [] }], balance: 5 },
    people: [{ id: 1, visit: null, gesture: null }, { id: 2, visit: { group: 4 }, gesture: miss }, { id: 3, visit: { group: 5 }, gesture: { kind: 'wait', place: 7 } }], now: 9,
  }
  const before = structuredClone(old), { money, people, ...rest } = withMoments(old as unknown as Plain) as unknown as typeof old
  assert.deepEqual([rest, money], [{ now: 9 }, { days: [{ day: 1, causes: [{ cause: 'missing', product: 'rice', customers: 3, lost: null, moment: null }] }, { day: 2, causes: [] }], balance: 5 }])
  assert.deepEqual(people, [
    { id: 1, visit: null, gesture: null }, { id: 2, visit: { group: 4, moment: null }, gesture: { ...miss, price: null } }, { id: 3, visit: { group: 5, moment: null }, gesture: { kind: 'wait', place: 7 } },
  ])
  assert.deepEqual(old, before, 'la partita vecchia resta com’era')

  // un altro che esce lo stesso giorno: quanti sono si sa, quanto valevano tutti no; di un'altra causa invece sì
  Object.assign(state.money.days[0], { causes: money.days[0].causes })
  gone(state, 'missing', 'rice', 300)
  gone(state, 'missing', 'salt', 90)
  assert.deepEqual(causes(state).map((one) => [aboutOf(one), one.customers, one.lost]), [['rice', 4, null], ['salt', 1, 90]])
  sound(state)
})
