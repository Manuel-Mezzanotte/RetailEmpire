import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS, getGoods, isBuilt } from '../../src/catalog'
import { advance, check, createGame, fingerprint, pack, readPage, unpack } from '../../src/rules'
import { openReady, READY, replay } from '../../src/ready'
import { homeOf } from '../../src/rules/customers/neighbourhood'
import { cellNumber, lot } from '../../src/shared/basics'
import type { AccountPage } from '../../src/shared/pages/account'
import type { CheckoutPage } from '../../src/shared/pages/checkout'
import type { LedgerPage } from '../../src/shared/pages/ledger'
import { go, START } from './node-rules'

const DAY = 1_440_000

test('ogni partita pronta si rifà fino in fondo, con i conti che tornano, e viene sempre uguale', () => {
  assert.equal(new Set(READY.map(({ name }) => name)).size, READY.length, 'due hanno lo stesso nome')
  for (const { name } of READY) {
    assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/, 'il nome va nell’indirizzo della pagina')
    const state = openReady(name)
    assert.deepEqual(check(state), [], name)
    assert.equal(fingerprint(openReady(name)), fingerprint(state), name)
  }
  assert.throws(() => openReady('che-non-c-e'), /non c'è/)
})

test('la partita pronta «first-day» è il primo minuto di PA-28: giorno 1, 07:00, negozio vuoto', () => {
  const { now, people, furniture, deliveries, history } = openReady('first-day')
  assert.equal(now, 420_000)
  assert.equal(people.length, 1)
  assert.deepEqual([...new Set(furniture.map(({ model }) => model))], ['sidewalk', 'parking-space'], 'solo ciò che è del lotto')
  assert.deepEqual([deliveries.length, history.goods.length], [0, 0])
})

test('la partita pronta «first-furniture»: con i 1.500 € dell’inizio, tre pacchi da montare e due sagome in viaggio', () => {
  const { now, furniture, money, people: [owner] } = openReady('first-furniture'), bought = furniture.slice(-5)
  assert.deepEqual([now, money.balance], [538_000, 10_000], 'le 08:58, e 100 €')
  assert.deepEqual(bought.map(({ model, state, wake }) => [model, state, wake]), [
    ['checkout-compact', 'ghost', 540_000], ['wall-shelf-small', 'parcel', null], ['wall-shelf-small', 'parcel', null], ['gondola-small', 'parcel', null],
    ['wall-shelf-small', 'ghost', 598_000],
  ])
  assert.deepEqual([owner.cell, owner.from], [cellNumber(lot(3, 4)), null], 'il proprietario è davanti ai pacchi')
  const { moves } = READY.find(({ name }) => name === 'first-furniture')!
  assert.ok(moves.every(({ command }) => !command.do.startsWith('dev.')), 'solo mosse che può fare un giocatore')
})

test('la partita pronta «full-plan»: i 26 arredi di CO-E7, tutti verdi, pronti e riforniti, con due 002 al posto dei due 037', () => {
  const { now, furniture, money, deliveries, dock } = openReady('full-plan')
  const bought = furniture.filter(({ model }) => model !== 'sidewalk' && model !== 'parking-space')
  assert.equal(now, 420_000)
  assert.deepEqual(bought.map(({ model, place: { col, row, facing } }) => `${model} ${col - 48},${row - 66} ${facing}`), [
    'checkout-compact 9,9 1', 'checkout-compact 9,7 1',
    'wall-shelf-small 2,2 2', 'wall-shelf-small 3,2 2', 'wall-shelf-small 4,2 2', 'wall-shelf-small 5,2 2', 'wall-shelf-small 6,2 2', 'wall-shelf-small 7,2 2',
    'fridge-double-door 8,2 2', 'fridge-double-door 10,2 2',
    'wall-shelf-small 2,4 1', 'wall-shelf-small 2,5 1', 'wall-shelf-small 2,6 1', 'wall-shelf-small 2,7 1', 'wall-shelf-small 2,8 1', 'wall-shelf-small 2,9 1', 'wall-shelf-small 2,10 1',
    'gondola-small 4,5 0', 'gondola-small 6,5 0', 'wall-shelf-large 4,8 0', 'wall-shelf-large 4,10 0',
    'storage-rack-small 16,2 2', 'storage-rack-small 17,2 2', 'storage-rack-small 18,2 2', 'storage-rack-small 19,2 2', 'storage-rack-small 20,2 2',
  ])
  assert.ok(bought.every(({ state }) => state === 'ready'))
  assert.deepEqual(bought.slice(0, 2).map(({ shelves }) => shelves), [1, 2].map(() => [{ label: 'paper-bags', product: 'paper-bags', units: 500 }]), 'due casse piene di buste')
  // costano 8.410 €, e ogni arredo in sala ha un prodotto su ogni ripiano; un deposito è vuoto, per la merce che arriva
  assert.equal(bought.reduce((sum, { paid }) => sum + paid, 0), 841_000)
  assert.ok(bought.slice(2, 21).every(({ shelves }) => shelves.every(({ label }) => label !== null)))
  assert.deepEqual(bought.slice(21).map(({ shelves }) => shelves.filter(({ units }) => units > 0).length), [2, 2, 2, 1, 0])
  assert.deepEqual([deliveries.length, dock.filter((spot) => spot !== null).length, money.balance > 1_000_000], [0, 0, true])
})

test('la partita pronta «first-fridge» è il negozio di prova della guida: 24 bottiglie di latte nel frigo, e cento buste alla cassa (CA-E9)', () => {
  const { furniture, history, growth } = openReady('first-fridge')
  assert.deepEqual(furniture.slice(-4).map(({ model }) => model), ['checkout-compact', 'wall-shelf-small', 'wall-shelf-small', 'fridge-double-door'])
  assert.deepEqual(furniture.at(-1)?.shelves.map(({ units }) => units), [8, 8, 8, 0, 0, 0, 0, 0, 0, 0])
  assert.deepEqual(furniture.at(-4)?.shelves, [{ label: 'paper-bags', product: 'paper-bags', units: 100 }])
  assert.deepEqual(history.goods, [{ product: 'fresh-milk', bought: 24, sold: 0, today: 0, billed: 0 }, { product: 'paper-bags', bought: 100, sold: 0, today: 0, billed: 0 }])
  assert.equal(growth.families.length, 1, 'i clienti chiedono solo il latte e chi sta con lui')
})

test('la partita pronta «first-bags»: una cassa senza buste, e allo scarico il loro collo e uno di riso, che si possono portare dentro tutti e due', () => {
  const state = openReady('first-bags'), { now, dock, truck, furniture, people: [owner] } = state
  assert.equal(now, 570_000)
  assert.deepEqual(dock.map((crate) => crate && [crate.product, crate.units]), [['rice', 10], ['paper-bags', 100], null, null, null, null])
  assert.deepEqual(furniture.slice(-3).map(({ model, shelves }) => [model, shelves[0].units]), [['checkout-compact', 0], ['wall-shelf-small', 0], ['storage-rack-small', 0]])
  const page = readPage(state, { page: 'dock' })
  assert.deepEqual(page && 'can' in page && page.can, { store: null, move: { code: 'impossible' } })
  assert.deepEqual([truck.doing, owner.goods, owner.cell], ['away', [], cellNumber(lot(16, 8))], 'il camion è già andato via, e il proprietario è lì accanto con le mani vuote')
})
test('la partita pronta «first-line»: il negozio è aperto, almeno due clienti in fila e nessuno che serve, e il proprietario è libero', () => {
  const state = openReady('first-line'), { now, furniture, people: [owner] } = state, checkout = furniture.find(({ model }) => model === 'checkout-compact')
  assert.equal(now, 514_000)
  const page = readPage(state, { page: 'furniture', of: checkout?.id })
  assert.ok(page?.page === 'checkout')
  const { says, serves, waiting, waited, receipts, can } = page as CheckoutPage
  assert.ok(waiting >= 2 && waited !== null, `in fila sono ${waiting}`)
  assert.deepEqual([says, serves, receipts, can.serve], [{ code: 'checkout.unserved', waiting }, null, 0, null])
  assert.deepEqual([owner.goods, owner.cell], [[], cellNumber(lot(18, 8))])
})
test('la partita pronta «first-delivery»: quattro colli allo scarico che si possono portare dentro, tranne il latte, e un camion che sta entrando', () => {
  const state = openReady('first-delivery'), { now, dock, truck, deliveries, furniture, people: [owner] } = state
  assert.equal(now, 660_000)
  assert.deepEqual(dock.map((crate) => crate && [crate.product, crate.units]), [['spaghetti', 20], ['spaghetti', 20], ['rice', 10], ['fresh-milk', 24], null, null])
  assert.deepEqual([truck.doing, deliveries.map(({ goods, wake }) => [goods, wake])], ['coming', [[[{ product: 'penne', units: 24 }, { product: 'flour', units: 12 }], 661_000]]], 'arriva fra un minuto')
  assert.deepEqual(furniture.slice(-3).map(({ model, shelves }) => [model, shelves.every(({ units }) => units === 0)]), Array.from({ length: 3 }, () => ['storage-rack-small', true]))
  const page = readPage(state, { page: 'dock' })
  assert.deepEqual(page && 'can' in page && page.can, { store: null, move: { code: 'impossible' } })
  assert.deepEqual([owner.goods, owner.cell], [[], cellNumber(lot(16, 8))], 'il proprietario è lì accanto, con le mani vuote')
})

test('la partita pronta «tenth-day»: dieci giorni di conti, i primi due con i soli totali; salvata e riaperta è la stessa, e va avanti uguale', () => {
  const state = openReady('tenth-day'), again = unpack(pack(state))
  assert.equal(state.now, 9 * DAY + 630_000, 'le 10:30 del decimo giorno')
  const account = readPage(state, { page: 'account' }), ledger = readPage(state, { page: 'ledger' })
  assert.ok(account?.page === 'account' && ledger?.page === 'ledger')
  const { today, previous, next, receipts, without } = account as AccountPage, { rows, days, choices } = ledger as LedgerPage
  assert.deepEqual([today, previous, next, receipts > 0, without > 0], [true, 9, null, true, true])
  assert.deepEqual([days.map(({ day }) => day), choices], [[2, 1], ['dept-pantry', 'dept-chilled']])
  assert.deepEqual([...new Set(rows.map(({ kind }) => kind))].sort(), ['furniture', 'goods', 'resale', 'sale'])
  assert.equal(fingerprint(again), fingerprint(state))
  for (const one of [state, again]) advance(one, one.now + 60_000)
  assert.equal(fingerprint(again), fingerprint(state), 'un’ora dopo')
})

test('la partita pronta «neighbourhood», CL-04 e CL-05: un negozietto al giorno 10, con cestini e carrelli, e in sala un gruppo di ogni profilo che può venire', () => {
  const state = openReady('neighbourhood'), { now, people, furniture, visits, money, groups, history } = state
  assert.equal(now, 9 * DAY + 600_000, 'le 10:00 del decimo giorno')
  assert.equal(visits.openDays, 9)
  assert.ok(money.days.slice(0, 9).every(({ receipts }) => receipts > 20), 'ha venduto tutti i giorni')
  const inside = people.filter(({ visit }) => visit?.party?.entered && !visit.leaving)
  // i tecnologici non trovano niente (CL-21), e gli abituali non ci sono ancora (CL-10)
  assert.deepEqual([...new Set(inside.map(({ visit }) => homeOf(visit!.group).profile))].sort(), ['family', 'senior', 'student', 'visitor', 'wealthy', 'worker'], 'se cambiano le regole dei clienti, si cambiano il seme e l’ora')
  assert.ok(inside.some(({ visit }) => visit!.party!.people > 1), 'qualcuno è in compagnia')
  assert.deepEqual(furniture.filter(({ model }) => ['cart-row', 'basket-stand-small'].includes(model)).map(({ model, state: stage }) => [model, stage]), [['cart-row', 'ready'], ['basket-stand-small', 'ready']])
  assert.ok(groups.length > 100 && history.visits.length > 100, `${groups.length} gruppi, ${history.visits.length} visite`)
  const again = unpack(pack(state))
  for (const one of [state, again]) advance(one, one.now + 60_000)
  assert.equal(fingerprint(again), fingerprint(state), 'salvata e riaperta va avanti uguale')
})

test('la partita pronta «everything», CL-65: ogni prodotto che si vende ha un ripiano, e in sala c’è chi ha le mani libere, chi il cestino e più di un carrello', () => {
  const state = openReady('everything'), labels = new Set(state.furniture.flatMap(({ shelves }) => shelves.map(({ label }) => label)))
  assert.deepEqual(PRODUCTS.filter((product) => isBuilt(product) && !labels.has(product.id)).map(({ id }) => id), [], 'un reparto nuovo va aggiunto ai suoi ripiani')
  assert.equal(state.now, 8 * DAY + 765_000, 'le 12:45 del nono giorno')
  const by = state.people.flatMap(({ visit }) => (visit?.party?.entered && !visit.leaving ? [visit.party.carrier] : []))
  assert.ok(by.includes('hand') && by.includes('basket') && by.filter((one) => one === 'cart').length >= 2, `in sala: ${by.join(', ')}: se cambiano le regole dei clienti, si cambiano il seme e l’ora`)
  assert.ok(state.money.days.slice(0, 8).every(({ receipts }) => receipts > 20), 'ha venduto tutti i giorni')
  const again = unpack(pack(state))
  for (const one of [state, again]) advance(one, one.now + 60_000)
  assert.equal(fingerprint(again), fingerprint(state), 'salvata e riaperta va avanti uguale')
})

test('la partita pronta «two-checkouts»: due casse servite nello stesso momento, con almeno otto persone in fila a ognuna, e dei carrelli', () => {
  const state = openReady('two-checkouts'), { now, people, lines, furniture } = state
  assert.equal(now, 632_000, 'le 10:32')
  const scans = people.flatMap(({ kind, gesture }) => (gesture?.kind === 'scan' ? [[kind, gesture.checkout]] : []))
  assert.deepEqual(scans, lines.map(({ checkout }) => ['employee', checkout]), 'ognuna ha il suo cassiere, che passa la spesa')
  assert.deepEqual([lines.length, lines.every((line) => line.people.length >= 8)], [2, true], `in fila: ${lines.map((line) => line.people.length).join(' e ')}`)
  assert.ok(furniture.some(({ model, state: stage }) => model === 'cart-row' && stage === 'ready'))
  // servono tutti e due fino alla chiusura, e poi restano lì: la partita si salva e si riapre anche allora
  advance(state, now + 15_000)
  assert.equal(new Set(state.money.rows.filter(({ kind }) => kind === 'sale').map(({ about }) => about)).size, 2, 'scontrini da tutte e due')
  for (let hour = 0; hour < 24; hour++) { advance(state, state.now + 60_000); assert.deepEqual(check(state), [], `dopo ${hour + 1} ore`) }
  assert.deepEqual([state.people.filter(({ kind }) => kind === 'employee').length, state.tasks.length], [2, 0], 'al mattino nessuno li ha rimessi a servire')
  assert.equal(fingerprint(unpack(pack(state))), fingerprint(state))
})

test('una mossa che non si può più fare dice quale, invece di dare un’altra partita', () => {
  const at = 421_000, later = 422_000, there = { ...lot(5, 5), facing: 2 } as const
  const shelf = { do: 'dev.furniture', model: 'wall-shelf-small', place: there } as const
  assert.throws(() => replay(createGame(START), [{ at, command: go(5, 5) }, { at: later, command: { do: 'owner.go', to: { col: 60, row: 77, floor: 3 } } }]), /la mossa 2, «owner\.go» a 422000, non si può più fare/)
  // un arredo dove ce n'è già uno, un prodotto che lì non ci sta, un ripiano che non c'è
  assert.throws(() => replay(createGame(START), [{ at, command: shelf }, { at, command: shelf }]), /la mossa 2, «dev\.furniture» a 421000, non si può più fare: \{"code":"place\.taken"/)
  assert.throws(() => replay(createGame(START), [{ at, command: { ...shelf, goods: [{ product: 'fresh-milk', units: 1 }] } }]), /la mossa 1.*"shelf\.needs"/)
  assert.throws(() => replay(createGame(START), [{ at, command: { ...shelf, goods: Array.from({ length: 2 }, () => ({ product: 'rice', units: 1 })) } }]), /non ha 2 ripiani/)
  // un cassiere dove non c'è una cassa
  assert.throws(() => replay(createGame(START), [{ at, command: { do: 'dev.cashier', checkout: 999 } }]), /la mossa 1, «dev\.cashier» a 421000, non si può più fare: \{"code":"gone"/)
  // i soldi in più si danno per primi: dopo, il registro non tornerebbe
  assert.throws(() => replay(createGame(START), [{ at, command: shelf }, { at: later, command: { do: 'dev.money', more: 100 } }]), /si cambia prima di ogni altra mossa/)
})

test('i ripiani di nuovo pieni: ogni pezzo è comprato e pagato, e ciò che non ha un prodotto resta vuoto', () => {
  const shelf = { do: 'dev.furniture', model: 'gondola-small', place: { ...lot(5, 5), facing: 0 }, goods: [{ product: 'rice', units: 3 }] } as const, at = 421_000
  const state = replay(createGame(START), [{ at, command: { do: 'dev.money', more: 100_000 } }, { at, command: shelf }]), { balance } = state.money
  replay(state, [{ at, command: { do: 'dev.refill' } }])
  const [rice, empty] = state.furniture.at(-1)!.shelves, more = rice.units - 3
  assert.ok(more > 0)
  assert.deepEqual(empty, { label: null, product: null, units: 0 })
  assert.deepEqual([balance - state.money.balance, state.history.goods.map(({ product, bought }) => [product, bought])], [more * getGoods('rice').cost, [['rice', rice.units]]])
  // pieni sono già pieni: non si paga altro
  const full = fingerprint(state)
  replay(state, [{ at, command: { do: 'dev.refill' } }])
  assert.equal(fingerprint(state), full)
  assert.deepEqual(check(state), [])
})
