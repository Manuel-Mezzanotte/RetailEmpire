// La cassa (PA-33…35, CL-86, CL-92, CL-93, CL-159, CL-160): il proprietario serve, un cliente dopo l'altro. I clienti li mette la prova, con la
// spesa già fatta e la merce presa davvero da un ripiano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PAPER_BAGS } from '../../src/catalog'
import { advance, apply, check, fingerprint, pack, readPage, snapshot, takeFrame, unpack, type State } from '../../src/rules'
import { goToCheckout, isInPlace, waitsAt } from '../../src/rules/checkout/line'
import { resaleOf } from '../../src/rules/commands/furniture-sell'
import { moveUnits, type Where } from '../../src/rules/goods/move'
import { openNow } from '../../src/rules/hours/opening'
import { pay } from '../../src/rules/money/pay'
import { ownerOf } from '../../src/rules/people/owner'
import { getById, type PersonState, type Scanning } from '../../src/rules/state'
import { taskOf } from '../../src/rules/tasks/list'
import { setWake } from '../../src/rules/time/wakes'
import type { Id } from '../../src/shared/basics'
import type { OwnerWork } from '../../src/shared/commands'
import { ACTION, readSegments } from '../../src/shared/frame'
import type { CheckoutPage } from '../../src/shared/pages/checkout'
import type { NoticesPage } from '../../src/shared/pages/notices'
import type { OwnerPage } from '../../src/shared/pages/owner'
import { sayNotice } from '../../src/text'
import { label, restock } from './errands'
import { E, S, put } from './placing'
import { go, inLot, must, newShop, order, pass, sound } from './shop'
import { atDock, toDock, toHand, toShelf } from './stock'
import { come } from './visits'

const MILK = 'fresh-milk'
/** Un frigo con 24 bottiglie di latte e una cassa con delle buste. */
function shop(bags = 100): { state: State; fridge: Id; till: Id } {
  const state = newShop(), fridge = put(state, ['fridge-single-door', 2, 2, S]), till = put(state, ['checkout-compact', 9, 9, E])
  for (const shelf of [1, 2, 3]) toShelf(state, fridge, shelf, MILK, 8)
  if (bags > 0) toShelf(state, till, 1, PAPER_BAGS, bags)
  return { state, fridge, till }
}
/** Un cliente che ha preso delle bottiglie dal frigo, e va a pagarle. */
function shopper(state: State, fridge: Id, units = 1, price = 160): PersonState {
  const person = come(state, { group: state.nextId, taken: [{ product: MILK, units, price }] })
  let left = units
  for (const shelf of [1, 2, 3]) {
    const some = Math.min(left, getById(state.furniture, fridge, 'il frigo').shelves[shelf - 1].units)
    if (some > 0) moveUnits(state, { product: MILK, units: some, from: { at: 'onShelf', furniture: fridge, shelf }, to: { at: 'withCustomer', person: person.id } })
    left -= some
  }
  goToCheckout(state, person)
  return person
}
const serve = (state: State, station: Id): number => must(state, { do: 'owner.work', work: { kind: 'serve', station } })
const milkOf = (state: State, fridge: Id): number => getById(state.furniture, fridge, 'il frigo').shelves.reduce((sum, { product, units }) => (product === MILK ? sum + units : sum), 0)
const bagsAt = (state: State, till: Id): number => getById(state.furniture, till, 'la cassa').shelves[0].units
const sales = (state: State) => state.money.rows.filter(({ kind }) => kind === 'sale')
/** Un passo alla volta, finché succede. */
function until(state: State, happens: () => boolean, most = 600): void {
  for (let steps = 0; !happens(); steps++) { assert.ok(steps < most, 'non succede mai'); pass(state, 0.1) }
}

test('CL-92: un cliente compra una bottiglia di latte delle 24: ne restano 23, entra 1,60 €, uno scontrino solo, una busta in meno, 2 XP', () => {
  const { state, fridge, till } = shop(), owner = ownerOf(state), { balance } = state.money, { xp } = state.growth
  const customer = shopper(state, fridge)
  serve(state, till)
  until(state, () => sales(state).length > 0)
  assert.equal(milkOf(state, fridge), 23)
  assert.deepEqual([state.money.balance - balance, state.growth.xp - xp, bagsAt(state, till)], [160, 2, 99])
  const [{ about, amount, lines }] = sales(state)
  assert.deepEqual([about, amount, lines], [till, 160, [{ product: MILK, units: 1, price: 160 }, { product: PAPER_BAGS, units: 1, price: 0 }]])
  assert.deepEqual([customer.goods, customer.visit!.leaving, state.lines], [[], true, []], 'se ne va, e la spesa non è più nel conto')
  assert.deepEqual([taskOf(state, owner)?.work, owner.gesture], [{ kind: 'serve', station: till }, null], 'e chi serve resta lì')
  pass(state, 40)
  assert.deepEqual([state.people.length, sales(state).length], [1, 1])
})

test('CL-86: passare la spesa dura 0,25 minuti a pezzo, almeno 1,2; poi il cliente paga in 1 minuto', () => {
  for (const [units, scanning] of [[1, 1_200], [4, 1_200], [5, 1_250], [12, 3_000]] as const) {
    const { state, fridge, till } = shop(), owner = ownerOf(state), customer = shopper(state, fridge, units)
    serve(state, till)
    until(state, () => owner.gesture !== null)
    assert.deepEqual([owner.gesture, owner.wake! - owner.since], [{ kind: 'scan', checkout: till, customer: customer.id }, scanning + 1_000], `${units} pezzi`)
    assert.equal(customer.gesture, null, 'intanto aspetta')
    until(state, () => customer.gesture !== null)
    assert.deepEqual([customer.gesture, customer.since - owner.since, customer.wake], [{ kind: 'pay', checkout: till }, scanning, owner.wake], `${units} pezzi`)
    until(state, () => customer.gesture === null)
    assert.equal(sales(state).length, 1)
  }
})

test('PA-33, SC-59: a metà di uno scontrino, qualunque cosa gli si chieda, la scheda del proprietario dice che lo finisce; poi dice quello che fa', () => {
  const orders: readonly (readonly [string, (state: State, shelf: Id) => void, unknown, unknown])[] = [
    ['si ferma', (state) => must(state, { do: 'owner.stop' }), { code: 'impossible' }, { code: 'owner.idle' }],
    ['va da un’altra parte', (state) => must(state, go(3, 9)), null, { code: 'owner.going' }],
    ['va a rifornire', (state, shelf) => must(state, restock(shelf, 1)), null, { code: 'owner.restock', product: 'rice' }],
  ]
  for (const [what, give, stop, then] of orders) {
    const { state, fridge, till } = shop(), owner = ownerOf(state), shelf = put(state, ['wall-shelf-small', 5, 2, S]), card = () => readPage(state, { page: 'owner' }) as OwnerPage
    const { model, number } = getById(state.furniture, till, 'la cassa'), here = { id: till, model, number }
    label(state, shelf, 'rice')
    toDock(state, 0, 'rice', 10)
    shopper(state, fridge)
    serve(state, till)
    until(state, () => owner.gesture !== null)
    assert.deepEqual(card().says, { code: 'owner.serve', furniture: here })
    give(state, shelf)
    until(state, () => {
      if (sales(state).length > 0) return true
      assert.deepEqual([card().says, card().can.stop], [{ code: 'owner.finishing', furniture: here }, stop], what)
      return false
    })
    assert.deepEqual(card().says, then, what)
  }
})

test('CL-159: una busta ogni dieci pezzi, per eccesso; se ne restano meno bastano quelle', () => {
  for (const [units, bags, left] of [[10, 100, 99], [11, 100, 98], [21, 3, 0], [21, 1, 0]] as const) {
    const { state, fridge, till } = shop(bags)
    shopper(state, fridge, units)
    serve(state, till)
    until(state, () => sales(state).length > 0)
    assert.equal(bagsAt(state, till), left, `${units} pezzi, ${bags} buste`)
  }
})

test('PA-34: serve un cliente dopo l’altro, e resta alla cassa anche a fila vuota', () => {
  const { state, fridge, till } = shop(), owner = ownerOf(state)
  serve(state, till)
  pass(state, 20)
  assert.deepEqual([inLot(owner.cell), owner.facing, owner.wake, owner.gesture], [[8, 9], E, null, null], 'dietro la cassa, girato verso di lei')
  const people = [1, 2, 3].map(() => shopper(state, fridge))
  until(state, () => sales(state).length === 3)
  assert.deepEqual(people.map(({ visit }) => visit!.leaving), [true, true, true])
  pass(state, 40)
  assert.deepEqual([inLot(owner.cell), taskOf(state, owner)?.work, state.people.length], [[8, 9], { kind: 'serve', station: till }, 1])
  shopper(state, fridge)
  until(state, () => sales(state).length === 4)
})

test('PA-34: chiuso il negozio e uscito l’ultimo cliente «Servi» finisce da solo, e la lista va avanti; alla riapertura non riparte, nemmeno dopo un salto', () => {
  const { state, fridge, till } = shop(), owner = ownerOf(state), shelf = put(state, ['wall-shelf-small', 5, 2, S]), kinds = (): string[] => state.tasks.map(({ work }) => work.kind)
  label(state, shelf, 'rice')
  toDock(state, 0, 'rice', 10)
  openNow(state)
  const customer = shopper(state, fridge)
  must(state, restock(shelf, 1))
  serve(state, till)
  must(state, { do: 'owner.sort', task: state.tasks[1].id, before: state.tasks[0].id })
  assert.deepEqual(kinds(), ['serve', 'restock'], 'cliccato nella lista, passa davanti')
  must(state, { do: 'shop.close' })
  until(state, () => sales(state).length === 1)
  assert.deepEqual([kinds(), state.shop.state], [['serve', 'restock'], 'closing'], 'finché c’è qualcuno dentro resta alla cassa')
  until(state, () => state.shop.state === 'closed')
  assert.deepEqual([kinds(), customer.visit!.leaving], [['restock'], true])
  must(state, { do: 'time.skip', before: 0 })
  while (state.shop.state !== 'open') pass(state, 1)
  assert.deepEqual([kinds(), getById(state.furniture, shelf, 'lo scaffale').shelves[0].units, owner.gesture], [[], 10, null])
})

test('PA-35: il proprietario fa ogni lavoro da solo, il primo giorno come dopo un mese', () => {
  for (const day of [1, 31]) {
    const { state, fridge, till } = shop(20), owner = ownerOf(state)
    advance(state, (day - 1) * 1_440_000 + 420_000)
    const rack = put(state, ['cold-storage-rack', 15, 2, S]), box = put(state, ['wall-shelf-small', 6, 2, S], 'parcel'), full = (): number => milkOf(state, fridge)
    const done = (what: string, work: OwnerWork, happened: () => boolean): void => {
      must(state, { do: 'owner.work', work })
      assert.deepEqual(state.tasks.map(({ who }) => who), [owner.id], `giorno ${day}, ${what}: lo fa lui`)
      for (let minute = 0; !happened(); minute++) { assert.ok(minute < 60, `giorno ${day}: non finisce mai, ${what}`); pass(state, 1) }
    }
    // a ogni lavoro la sua prova: se ne nasce uno nuovo qui non torna più, e va aggiunto
    const jobs: Record<OwnerWork['kind'], () => void> = {
      build: () => done('monta', { kind: 'build', furniture: box }, () => getById(state.furniture, box, 'lo scaffale').state === 'ready'),
      takeBack: () => done('riporta in magazzino', { kind: 'takeBack', furniture: fridge, shelves: [1] }, () => full() === 16 && owner.goods.length === 0),
      restock: () => done('rifornisce', { kind: 'restock', furniture: fridge, shelves: [1] }, () => full() === 24),
      restockProduct: () => {
        toDock(state, 0, PAPER_BAGS, 100)
        done('rifornisce tutti', { kind: 'restockProduct', product: PAPER_BAGS }, () => bagsAt(state, till) === 120)
      },
      store: () => {
        toDock(state, 0, MILK, 12)
        done('porta in magazzino', { kind: 'store' }, () => state.dock[0] === null && owner.goods.length === 0)
      },
      putBack: () => {
        must(state, { do: 'owner.stop' })
        toHand(state, MILK, 6)
        done('rimette a posto', { kind: 'putBack' }, () => owner.goods.length === 0)
      },
      serve: () => {
        shopper(state, fridge)
        done('serve', { kind: 'serve', station: till }, () => sales(state).length === 1)
      },
    }
    for (const kind of ['build', 'takeBack', 'restock', 'restockProduct', 'store', 'putBack', 'serve'] as const) jobs[kind]()
    const stored = getById(state.furniture, rack, 'lo scaffale del magazzino').shelves.reduce((sum, { units }) => sum + units, 0)
    assert.deepEqual([stored, atDock(state).filter((spot) => spot !== null)], [12, [[MILK, 6]]], 'il collo in magazzino, e ciò che aveva in mano dov’era prima')
  }
})

test('CL-64: alla cassa paga il prezzo che ha visto, anche se intanto il giocatore l’ha cambiato', () => {
  const { state, fridge, till } = shop(), { balance } = state.money
  shopper(state, fridge, 2, 160)
  must(state, { do: 'price.set', product: MILK, price: 250 })
  shopper(state, fridge, 1, 250)
  serve(state, till)
  until(state, () => sales(state).length === 1)
  must(state, { do: 'price.set', product: MILK, price: 90 })
  until(state, () => sales(state).length === 2)
  assert.deepEqual([sales(state).map(({ amount }) => amount), state.money.balance - balance], [[320, 250], 570])
})

test('CL-93: dopo il pagamento la spesa non torna più indietro, e i soldi restano: né un reso né un rimborso', () => {
  const { state, fridge, till } = shop(), { balance } = state.money, customer = shopper(state, fridge, 3)
  serve(state, till)
  until(state, () => sales(state).length > 0)
  assert.deepEqual([customer.goods, state.money.balance - balance], [[], 480])
  // il cliente e il proprietario non possono riprenderla, e nessun posto può riaverla
  const places: readonly Where[] = [{ at: 'withCustomer', person: customer.id }, { at: 'carried', person: ownerOf(state).id }, { at: 'onShelf', furniture: fridge, shelf: 1 }, { at: 'atDock', crate: 0 }, { at: 'supplier' }]
  for (const to of places) assert.throws(() => moveUnits(state, { product: MILK, units: 1, from: { at: 'sold' }, to }), /ME-03/, to.at)
  // e fino a mezzanotte, mentre esce, il saldo non scende mai
  while (state.now < 1_440_000) { advance(state, state.now + 1_000); assert.equal(state.money.balance - balance, 480) }
  assert.deepEqual([state.people.length, sales(state).length, milkOf(state, fridge)], [1, 1, 21])
})

test('PA-33: uno scontrino cominciato si finisce sempre, qualunque ordine arrivi; poi si fa quello nuovo, e chi è in fila aspetta', () => {
  const orders: readonly (readonly [string, (state: State) => void, (owner: PersonState) => void])[] = [
    ['va da un’altra parte', (state) => must(state, go(3, 9)), (owner) => assert.deepEqual(inLot(owner.cell), [3, 9])],
    ['si ferma', (state) => must(state, { do: 'owner.stop' }), (owner) => assert.deepEqual([inLot(owner.cell), owner.goal, owner.wake], [[8, 9], null, null])],
  ]
  for (const when of ['mentre passa la spesa', 'mentre il cliente paga']) for (const [what, give, then] of orders) {
    const { state, fridge, till } = shop(), owner = ownerOf(state), first = shopper(state, fridge), second = shopper(state, fridge)
    serve(state, till)
    until(state, () => (when === 'mentre passa la spesa' ? owner.gesture : first.gesture ?? second.gesture) !== null)
    const { gesture, wake } = owner
    give(state)
    assert.deepEqual([owner.gesture, owner.wake, taskOf(state, owner)], [gesture, wake, undefined], `${when}, ${what}`)
    sound(state)
    until(state, () => sales(state).length > 0)
    assert.equal(state.now, wake, 'né prima né dopo')
    pass(state, 20)
    then(owner)
    const waits = state.people.find(({ kind }) => kind === 'customer')!
    assert.deepEqual([sales(state).length, isInPlace(state, waits), inLot(waits.cell)], [1, true, [10, 9]], 'l’altro aspetta davanti alla cassa')
    serve(state, till)
    until(state, () => sales(state).length === 2)
  }
})

test('CL-160: senza buste non comincia nessuno, e chi serve resta lì; portate le buste si riparte', () => {
  const { state, fridge, till } = shop(0), owner = ownerOf(state), customer = shopper(state, fridge)
  serve(state, till)
  pass(state, 30)
  assert.deepEqual([sales(state).length, inLot(owner.cell), isInPlace(state, customer)], [0, [8, 9], true])
  toDock(state, 0, PAPER_BAGS, 100)
  must(state, restock(till, 1))
  until(state, () => bagsAt(state, till) === 100)
  assert.equal(sales(state).length, 0, 'finché non torna alla cassa non serve nessuno')
  serve(state, till)
  until(state, () => sales(state).length === 1)
  assert.equal(bagsAt(state, till), 99)
})

test('CL-90: chi aspetta a una cassa chiusa va a quella in cui si comincia a servire', () => {
  const { state, fridge, till } = shop(), customer = shopper(state, fridge)
  pass(state, 15)
  assert.deepEqual([inLot(customer.cell), isInPlace(state, customer)], [[10, 9], true])
  const other = put(state, ['checkout-compact', 5, 6, E])
  toShelf(state, other, 1, PAPER_BAGS, 5)
  // la pianta nuova sveglia tutti: qui il cliente si è già rimesso ad aspettare, e a muoverlo può essere solo «Servi»
  pass(state, 1)
  assert.deepEqual([isInPlace(state, customer), ownerOf(state).from, state.tasks.length], [true, null, 0])
  serve(state, other)
  until(state, () => sales(state).length === 1)
  assert.deepEqual([bagsAt(state, till), bagsAt(state, other)], [100, 4])
})

test('CL-160: se nessuno serve da nessuna parte, una cassa con le buste viene prima di una senza, per chi arriva e per chi è già in fila', () => {
  const { state, fridge, till } = shop(1), other = put(state, ['checkout-compact', 9, 4, E]), owner = ownerOf(state)
  toShelf(state, other, 1, PAPER_BAGS, 5)
  const waiting = (): Id[][] => [till, other].map((id) => state.lines.find(({ checkout }) => checkout === id)?.people.map(({ who }) => who) ?? [])
  // tutti e tre alla prima, dove si serve; l'unica busta è per il primo
  const [first, second, third] = [shopper(state, fridge), shopper(state, fridge), shopper(state, fridge)]
  serve(state, till)
  until(state, () => waiting()[0].length === 3)
  assert.deepEqual(waiting(), [[first.id, second.id, third.id], []])
  until(state, () => sales(state).length === 1)
  assert.equal(bagsAt(state, till), 0)
  pass(state, 15)
  assert.deepEqual([waiting(), inLot(owner.cell)], [[[], [second.id, third.id]], [8, 9]], 'chi serviva resta dov’è, finché non glielo si dice')
  // e chi arriva adesso non sceglie quella senza, anche se è più vicina
  const fourth = shopper(state, fridge)
  pass(state, 15)
  assert.deepEqual(waiting(), [[], [second.id, third.id, fourth.id]])
  serve(state, other)
  until(state, () => sales(state).length === 4)
  sound(state)
})

test('SC-131 e CL-160: finite le buste di una cassa, se un’altra ne ha l’avviso manda a servire lì; servita quella, o a negozio chiuso, dice di ordinarle', () => {
  // fra due che ne hanno, quella che ne ha di più: qui l'ultima comprata
  const { state, fridge, till } = shop(1), third = put(state, ['checkout-compact', 5, 9, E]), other = put(state, ['checkout-compact', 9, 4, E])
  toShelf(state, other, 1, PAPER_BAGS, 61)
  toShelf(state, third, 1, PAPER_BAGS, 60)
  const its = () => (readPage(state, { page: 'notices' }) as NoticesPage).notices.find(({ code, about }) => code === 'checkout.bags' && about === till)!
  const ordering = ['order', undefined, 'Ordina un collo di buste.', { page: { page: 'product', of: PAPER_BAGS } }]
  const says = (): unknown => { const { then, other: where } = its().data; return [then, where, sayNotice(its(), 'it').second, its().goTo] }
  openNow(state)
  pass(state, 1)
  assert.deepEqual(says(), ordering, 'finché una busta c’è si serve ancora qui')
  shopper(state, fridge)
  serve(state, till)
  until(state, () => sales(state).length === 1)
  must(state, { do: 'owner.stop' })
  const two = ['serve', { id: other, model: 'checkout-compact', number: 3 }, 'Servi dove ci sono ancora buste: Cassa 3.', { furniture: other }]
  assert.deepEqual(says(), two)
  assert.equal(sayNotice(its(), 'en').second, 'Serve where there are still bags: Checkout 3.')
  sound(state)
  serve(state, other)
  assert.deepEqual(says(), ordering, 'lì ci sta già andando: adesso c’è da ordinare')
  must(state, { do: 'owner.stop' })
  assert.deepEqual(says(), two)
  must(state, { do: 'shop.close' })
  assert.deepEqual([state.shop.state, says()], ['closing', two], 'chi è ancora dentro si può servire')
  until(state, () => state.shop.state === 'closed')
  pass(state, 1)
  assert.deepEqual(says(), ordering, 'a negozio chiuso non c’è nessuno da servire')
  // se stanno già arrivando si legge quando
  openNow(state)
  must(state, { do: 'goods.order', lines: [{ product: PAPER_BAGS, crates: 1 }], cost: 700 })
  assert.equal(its().data.then, 'arrives')
})

test('CL-160: fra due casse senza buste si resta alla più vicina; appena un collo arriva all’altra ci si va, anche se non ci serve nessuno', () => {
  const { state, fridge, till } = shop(0), other = put(state, ['checkout-compact', 9, 4, E]), customer = shopper(state, fridge)
  pass(state, 15)
  assert.equal(waitsAt(state, customer), till)
  toDock(state, 0, PAPER_BAGS, 100)
  must(state, restock(other, 1))
  until(state, () => bagsAt(state, other) > 0)
  pass(state, 15)
  assert.equal(waitsAt(state, customer), other)
})

test('PA-31: «Servi» si rifiuta con il suo motivo se la cassa non c’è, non è pronta o non è una cassa', () => {
  const { state, fridge, till } = shop()
  const ask = (station: Id) => { const answer = apply(state, { do: 'owner.work', work: { kind: 'serve', station } }); return answer.ok ? null : answer.why }
  assert.deepEqual([ask(999), ask(fridge)], [{ code: 'gone' }, { code: 'impossible' }])
  const late = put(state, ['checkout-compact', 5, 6, E], 'parcel')
  assert.deepEqual(ask(late), { code: 'notReady', furniture: { id: late, model: 'checkout-compact', number: 2 } })
  assert.equal(ask(till), null)
})

test('CL-86: la vista sa chi passa i pezzi e quanti sono, chi paga, e quanto vale lo scontrino', () => {
  const { state, fridge, till } = shop(), slotOf = snapshot(state).furniture.find(({ now }) => now.id === till)!.slot
  shopper(state, fridge, 5)
  serve(state, till)
  takeFrame(state)
  until(state, () => sales(state).length > 0)
  const frame = takeFrame(state), deeds = readSegments(frame).filter(({ action }) => action === ACTION.scan || action === ACTION.pay)
  assert.deepEqual(deeds.map(({ action, furniture, units }) => [action, furniture, units]), [[ACTION.scan, slotOf, 5], [ACTION.pay, slotOf, 0]])
  assert.deepEqual(frame.changes.filter(({ is }) => is === 'receipt'), [{ is: 'receipt', at: sales(state)[0].at, checkout: slotOf, total: 800 }])
})

test('SC-59: la scheda di una cassa dice chi serve, quanti aspettano e da quanto, e gli scontrini di oggi; «Servi» c’è finché non serve già qui', () => {
  const { state, fridge, till } = shop(), owner = ownerOf(state), no = { code: 'impossible' }
  const card = (): readonly unknown[] => {
    const { page, says, serves, waiting, waited, receipts, can } = readPage(state, { page: 'furniture', of: till }) as CheckoutPage
    assert.equal(page, 'checkout')
    return [says, serves, waiting, waited, receipts, can.serve]
  }
  const fine = { code: 'nothing.missing' }, unserved = (waiting: number) => ({ code: 'checkout.unserved', waiting })
  assert.deepEqual(card(), [fine, null, 0, null, 0, null])
  const first = shopper(state, fridge)
  until(state, () => isInPlace(state, first))
  assert.deepEqual(card(), [unserved(1), null, 1, 1_000, 0, null], 'un minuto cominciato si legge come uno')
  const second = shopper(state, fridge)
  until(state, () => isInPlace(state, second))
  pass(state, 4.5 - (state.now - state.lines[0].people[0].since) / 1_000)
  assert.deepEqual(card(), [unserved(2), null, 2, 4_000, 0, null], 'aspetta da quattro minuti e mezzo')
  serve(state, till)
  assert.deepEqual(card().slice(0, 3), [fine, 'going', 2], 'ci sta andando')
  assert.deepEqual(card()[5], no)
  until(state, () => owner.gesture !== null)
  assert.deepEqual([card()[1], card()[3]], ['here', Math.floor((state.now - state.lines[0].people[1].since) / 1_000) * 1_000], 'conta il secondo: il primo sta già passando')
  must(state, { do: 'owner.stop' })
  assert.deepEqual([card()[0], card()[1], card()[5]], [unserved(2), null, null], 'finisce lo scontrino, ma non serve più')
  until(state, () => sales(state).length === 1)
  assert.deepEqual([card()[2], card()[4]], [1, 1])
  serve(state, till)
  until(state, () => sales(state).length === 2)
  assert.deepEqual(card(), [fine, 'here', 0, null, 2, no])
  advance(state, 1_440_000)
  assert.equal(card()[4], 0, 'a mezzanotte si ricomincia')
  const empty = shop(0)
  shopper(empty.state, empty.fridge)
  pass(empty.state, 15)
  assert.equal((readPage(empty.state, { page: 'furniture', of: empty.till }) as CheckoutPage).says.code, 'bags.missing', 'senza buste non basta che qualcuno serva')
})

test('SC-131 e SC-132: appena un cliente aspetta e nessuno serve si apre l’avviso, con la sua icona; si chiude quando si parte per servire', () => {
  const { state, fridge, till } = shop(), { slot } = snapshot(state).furniture.find(({ now }) => now.id === till)!
  const open = (): readonly unknown[] => state.notices.filter(({ code, until }) => code === 'checkout.unserved' && until === null).map(({ about, data, since }) => [about, data, since])
  const icon = (): unknown => snapshot(state).furniture.find(({ now }) => now.id === till)!.icon
  const icons = (): readonly unknown[] => takeFrame(state).changes.flatMap((change) => (change.is === 'icon' && change.furniture === slot ? [change.icon] : []))
  const about = { id: till, model: 'checkout-compact', number: 1 }
  icons()
  shopper(state, fridge)
  assert.deepEqual([open(), icon()], [[], null], 'finché sta arrivando non aspetta')
  until(state, () => state.lines[0].people.length === 1)
  const [{ since }] = state.lines[0].people
  assert.deepEqual([open(), icon(), icons()], [[[till, { furniture: about, waiting: 1 }, since]], 'unserved', ['unserved']], 'appena arriva, non al minuto dopo')
  shopper(state, fridge)
  until(state, () => state.lines[0].people.length === 2)
  assert.deepEqual(open(), [[till, { furniture: about, waiting: 2 }, since]], 'lo stesso avviso, che adesso ne conta due')
  serve(state, till)
  assert.deepEqual([open(), icon(), icons()], [[], null, [null]], 'ci sta andando')
  until(state, () => sales(state).length === 1)
  pass(state, 0.1)
  assert.deepEqual(open(), [])
  must(state, { do: 'owner.stop' })
  assert.deepEqual([open().length, icon()], [1, 'unserved'], 'chi aspetta non ha più nessuno')
  // senza buste l'avviso è un altro
  const empty = shop(0)
  shopper(empty.state, empty.fridge)
  pass(empty.state, 15)
  assert.deepEqual(empty.state.notices.filter(({ until }) => until === null).map(({ code }) => code), ['checkout.bags'])
})

test('SC-131 e SC-126: finite le buste con la gente in fila l’avviso diventa urgente, dice quanti aspettano e torna da leggere; portate le buste si chiude', () => {
  const { state, fridge, till } = shop(1), about = { id: till, model: 'checkout-compact', number: 1 }
  const open = () => (readPage(state, { page: 'notices' }) as NoticesPage).notices.filter(({ code }) => code === 'checkout.bags').map(({ level, data, since, read }) => ({ level, data, since, read }))
  openNow(state)
  pass(state, 1)
  const [few] = open()
  assert.deepEqual(few, { level: 'warning', data: { furniture: about, units: 1, then: 'order' }, since: state.now, read: false })
  must(state, { do: 'notice.read', notices: state.notices.map(({ id }) => id) })
  for (let person = 0; person < 3; person++) shopper(state, fridge)
  serve(state, till)
  until(state, () => sales(state).length === 1)
  const { now } = state
  pass(state, 0.1)
  assert.deepEqual(open(), [{ level: 'urgent', data: { furniture: about, units: 0, then: 'order', stops: 'customers', waiting: state.lines[0].people.length }, since: now, read: false }], 'subito, e da leggere un’altra volta')
  until(state, () => state.lines[0].people.length === 2)
  pass(state, 1)
  assert.deepEqual(open().map(({ data, since }) => [sayNotice({ code: 'checkout.bags', about: till, data } as never, 'it'), since]),
    [[{ first: 'Cassa 1: senza buste', second: '2 clienti aspettano. Ordina un collo di buste.' }, now]], 'quanti sono cambia, ma è sempre lo stesso avviso')
  must(state, { do: 'notice.read', notices: state.notices.map(({ id }) => id) })
  assert.deepEqual([open()[0].read, open()[0].level], [true, 'urgent'])
  toDock(state, 0, PAPER_BAGS, 100)
  must(state, restock(till, 1))
  assert.deepEqual(open()[0].data, { furniture: about, units: 0, then: 'coming', stops: 'customers', waiting: 2 }, 'finché non arrivano sono fermi lo stesso')
  until(state, () => bagsAt(state, till) === 100)
  pass(state, 0.1)
  assert.deepEqual(open(), [])
})

test('un controllo sulla cassa si accorge di uno scontrino che non va, di chi paga da solo, e di chi serve e non si accorge di un cliente', () => {
  const found = (when: 'passa la spesa' | 'paga', spoil: (people: { readonly state: State; readonly owner: PersonState; readonly first: PersonState; readonly second: PersonState }) => void): readonly string[] => {
    const { state, fridge, till } = shop(), owner = ownerOf(state), first = shopper(state, fridge), second = shopper(state, fridge)
    serve(state, till)
    until(state, () => (when === 'paga' ? first : owner).gesture !== null)
    spoil({ state, owner, first, second })
    return [...new Set(check(state).map(({ rule }) => rule))]
  }
  for (const when of ['passa la spesa', 'paga'] as const) assert.deepEqual(found(when, () => {}), [])
  assert.deepEqual(found('passa la spesa', ({ owner, second }) => { owner.gesture = { ...(owner.gesture as Scanning), customer: second.id } }), ['PA-33'], 'lo scontrino di chi non è davanti')
  assert.deepEqual(found('passa la spesa', ({ state, owner }) => { setWake(state, 'person', owner, owner.wake! + 100) }), ['CL-86'], 'uno scontrino più lungo')
  assert.deepEqual(found('paga', ({ first }) => { first.since -= 100 }), ['CL-86'], 'uno che paga prima del tempo')
  assert.deepEqual(found('paga', ({ state, first }) => { setWake(state, 'person', first, first.wake! + 100) }), ['CL-86'], 'uno che finisce dopo chi lo serve')
  assert.deepEqual(found('passa la spesa', ({ owner }) => { owner.gesture = null; owner.wake = null }).slice(0, 1), ['PA-34'], 'chi serve, con un cliente davanti, fermo per sempre')
})

test('PA-119: salvata a metà di uno scontrino, la partita riparte e finisce uguale', () => {
  const { state, fridge, till } = shop(), owner = ownerOf(state), customer = shopper(state, fridge, 12)
  shopper(state, fridge)
  serve(state, till)
  for (const happens of [() => owner.gesture !== null, () => customer.gesture !== null]) {
    until(state, happens)
    const again = unpack(pack(state))
    const played = unpack(pack(state))
    pass(again, 20)
    pass(played, 20)
    assert.deepEqual([sales(again).length, fingerprint(again)], [2, fingerprint(played)])
  }
})

/** Tre in fila, nemmeno una busta, tre euro, e si chiude. Un collo di buste ne costa sette. */
function stranded(): ReturnType<typeof shop> {
  const its = shop(0), { state, fridge } = its
  getById(state.furniture, fridge, 'il frigo').paid = 100_000
  openNow(state)
  for (let i = 0; i < 3; i++) shopper(state, fridge)
  pay(state, { kind: 'works', amount: 300 - state.money.balance, about: null })
  pass(state, 30)
  must(state, { do: 'shop.close' })
  return its
}
const BAGS = { do: 'goods.order', lines: [{ product: PAPER_BAGS, crates: 1 }], cost: 700 } as const

test('CL-160: in chiusura con la gente in fila, senza buste e con 3 €, se ne ordina un collo lo stesso: il saldo va sotto zero, poi pagano tutti', () => {
  const { state, till } = stranded()
  assert.equal(state.shop.state, 'closing')
  must(state, BAGS)
  assert.equal(state.money.balance, -400)
  until(state, () => state.dock.some((spot) => spot?.product === PAPER_BAGS), 3_000)
  must(state, restock(till, 1))
  until(state, () => bagsAt(state, till) > 0)
  serve(state, till)
  until(state, () => sales(state).length === 3)
  assert.deepEqual([state.lines, bagsAt(state, till)], [[], 97])
  sound(state)
})

/** Le mosse che potrebbero sbloccarlo: se una riesce, o se il negozio ha chiuso, una via d'uscita c'è. */
const waysOut = (state: State): readonly string[] => [
  BAGS, { do: 'shop.open' } as const, ...state.furniture.map((piece) => ({ do: 'furniture.sell', furniture: piece.id, value: resaleOf(piece) }) as const),
].flatMap((command) => (order(unpack(pack(state)), command).ok ? [command.do] : []))

for (const [name, block] of [
  ['non c’è altro da vendere', (state, fridge) => { must(state, { do: 'furniture.sell', furniture: fridge, value: 30_000 }); pay(state, { kind: 'works', amount: -30_000, about: null }) }],
  ['lo scarico è pieno', (state) => { for (let crate = 0; crate < state.dock.length; crate++) toDock(state, crate, 'rice', 10) }],
] as const satisfies readonly (readonly [string, (state: State, fridge: Id) => void])[]) {
  test(`CL-160: in chiusura con la gente in fila, senza buste e senza soldi, si esce anche se ${name}`, () => {
    const { state, fridge } = stranded()
    block(state, fridge)
    pass(state, 60)
    sound(state)
    assert.ok(state.shop.state === 'closed' || waysOut(state).length > 0, 'il negozio resta in chiusura, e nessuna mossa si può fare')
  })
}
