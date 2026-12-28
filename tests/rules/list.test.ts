// La lista dei lavori del proprietario (PA-32…34, PA-128, PA-129, ME-65, SC-58, SC-231): in che ordine stanno, chi comincia, chi si
// interrompe e chi esce. Con la merce la stessa lista la rifà il quaderno (by-hand-work.ts), a caso, in tante partite.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, fingerprint, pack, readPage, unpack, type State } from '../../src/rules'
import { goToCheckout, isServed, waitsAt } from '../../src/rules/checkout/line'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import { getById } from '../../src/rules/state'
import { giveTask } from '../../src/rules/tasks/tasks'
import { cellNumber, type Id } from '../../src/shared/basics'
import type { Command, OwnerWork } from '../../src/shared/commands'
import type { DockPage } from '../../src/shared/pages/dock'
import type { OwnerPage } from '../../src/shared/pages/owner'
import type { ProductPage } from '../../src/shared/pages/product'
import type { TasksPage } from '../../src/shared/pages/tasks'
import type { Reply } from '../../src/shared/reasons'
import { customerAt, doNow, inHand, label, restock, standAt, takeBack, work } from './errands'
import { E, S, put } from './placing'
import { at, go, must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, toDock, toShelf } from './stock'

const SHELF = 'wall-shelf-small'
const build = (furniture: Id): Command => work({ kind: 'build', furniture }), serve = (station: Id): Command => work({ kind: 'serve', station })
const drop = (state: State, which: number): Command => ({ do: 'owner.drop', task: state.tasks[which].id })
const move = (state: State, which: number, before: number | null): Command => ({ do: 'owner.sort', task: state.tasks[which].id, before: before === null ? null : state.tasks[before].id })
const no = (code: string): Reply => ({ ok: false, why: { code } }) as Reply
/** La lista in una riga. Gli arredi si chiamano come nel negozio della prova. */
const lists = (state: State, names: Readonly<Record<Id, string>>): string => state.tasks.map(({ work: its }) => ('furniture' in its ? names[its.furniture] : 'station' in its ? `cassa ${names[its.station]}` : its.kind)).join(' ')
/** Tre pacchi in fila, due casse, e della merce: un ripiano di penne con il suo collo allo scarico. */
function shop() {
  const state = newShop(), [a, b, c] = [4, 7, 10].map((col) => put(state, [SHELF, col, 4, S], 'parcel'))
  const one = put(state, ['checkout-compact', 9, 9, E]), two = put(state, ['checkout-compact', 5, 9, E]), shelf = put(state, [SHELF, 2, 2, S])
  for (const till of [one, two]) toShelf(state, till, 1, 'paper-bags', 100)
  label(state, shelf, 'penne')
  toDock(state, 0, 'penne', 24)
  standAt(state, 4, 5)
  return { state, a, b, c, one, two, shelf, says: () => lists(state, { [a]: 'a', [b]: 'b', [c]: 'c', [one]: '1', [two]: '2', [shelf]: 'penne' }) }
}
const stage = (state: State, id: Id): string => state.furniture.find((piece) => piece.id === id)!.state
const reopened = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)

test('PA-32, PA-128: i lavori cliccati si fanno nell’ordine dei clic, uno alla volta, e dopo l’ultimo sta fermo', () => {
  const { state, a, b, c, says } = shop()
  for (const id of [b, a, c]) must(state, build(id))
  assert.equal(says(), 'b a c')
  // il primo è già cominciato, gli altri non tengono niente (PA-129)
  assert.deepEqual(state.tasks.map(({ trip, toFill }) => [trip, toFill]), [[null, []], [null, null], [null, null]])
  const order: string[] = []
  while (state.tasks.length > 0) { pass(state, 0.5); if (order.at(-1) !== says()) order.push(says()) }
  assert.deepEqual(order, ['b a c', 'a c', 'c', ''])
  assert.deepEqual([a, b, c].map((id) => stage(state, id)), ['ready', 'ready', 'ready'])
  pass(state, 30)
  assert.equal(ownerOf(state).wake, null, 'non si inventa altro')
})

test('PA-128: l’ordine si cambia; chi arriva davanti a tutti comincia subito, e chi era in corso diventa il secondo e riprende da dov’era (PA-33)', () => {
  const { state, a, b, c, says } = shop()
  for (const id of [a, b, c]) must(state, build(id))
  pass(state, 6)
  // spostando quelli in attesa quello in corso non si accorge di niente
  const { gesture, since } = ownerOf(state)
  must(state, move(state, 2, 1))
  assert.equal(says(), 'a c b')
  must(state, move(state, 1, null))
  assert.equal(says(), 'a b c')
  assert.deepEqual([ownerOf(state).gesture, ownerOf(state).since], [gesture, since])
  must(state, move(state, 2, 0))
  assert.deepEqual([says(), state.furniture.find(({ id }) => id === a)!.built], ['c a b', 6_000])
  pass(state, 0.1)
  assert.equal(ownerOf(state).gesture, null, 'è già in cammino')
  // davanti a sé stesso, o in fondo dov'è già: non cambia niente
  const before = fingerprint(state)
  must(state, move(state, 1, 1))
  must(state, move(state, 2, null))
  assert.equal(fingerprint(state), before)
  // sei passi, 15 minuti di montaggio, sei passi e i nove che mancavano: in tutto 28,8
  pass(state, 28.6)
  assert.deepEqual([stage(state, c), stage(state, a)], ['ready', 'parcel'])
  pass(state, 0.3)
  assert.equal(stage(state, a), 'ready')
  // mandare in fondo quello in corso fa cominciare il prossimo
  must(state, build(put(state, [SHELF, 12, 4, S], 'parcel')))
  must(state, move(state, 0, null))
  assert.equal(state.tasks.at(-1)!.work.kind === 'build' && says().endsWith('b'), true)
  assert.deepEqual(order(state, { do: 'owner.sort', task: 9_999, before: null }), no('gone'))
  assert.deepEqual(order(state, { do: 'owner.sort', task: state.tasks[0].id, before: 9_999 }), no('gone'))
})

test('PA-128, SC-58: lo stesso lavoro non entra due volte, nemmeno detto con i ripiani in un altro ordine', () => {
  const { state, a, b } = shop(), fridge = put(state, ['fridge-single-door', 12, 2, S])
  label(state, fridge, 'butter', 'butter')
  toDock(state, 1, 'butter', 20)
  must(state, build(a))
  must(state, build(b))
  must(state, restock(fridge, 1, 2))
  for (const again of [build(a), build(b), restock(fridge, 2, 1, 1)]) assert.deepEqual(order(state, again), no('work.listed'))
  must(state, restock(fridge, 1))
  assert.equal(state.tasks.length, 4, 'un ripiano solo è un altro lavoro')
})

test('PA-128: ne aspettano dieci al massimo, oltre a quello in corso; «Rimetti a posto» e uno interrotto entrano lo stesso', () => {
  const { state, shelf } = shop(), parcels: Id[] = []
  for (let index = 0; index < 11; index++) parcels.push(put(state, [SHELF, 2 + index, 6, S], 'parcel'))
  must(state, restock(shelf, 1))
  for (const id of parcels.slice(0, 10)) must(state, build(id))
  assert.deepEqual([state.tasks.length, order(state, build(parcels[10]))], [11, no('work.full')])
  while (inHand(state).length === 0) pass(state, 0.1)
  // passa davanti il montaggio, e il rifornimento interrotto torna in lista: sono sempre undici
  doNow(state)
  assert.deepEqual([state.tasks.length, state.tasks[1].work.kind], [11, 'restock'])
  // «Rimetti a posto» entra, ed esce il lavoro che portava quella merce
  must(state, work({ kind: 'putBack' }))
  assert.deepEqual([state.tasks.length, state.tasks[0].work.kind, state.tasks.some(({ work: its }) => its.kind === 'restock')], [11, 'putBack', false])
  while (state.tasks.length > 10) pass(state, 0.1)
  assert.deepEqual([atDock(state)[0], inHand(state)], [['penne', 24], []])
  must(state, build(parcels[10]))
  // anche la merce che nessun lavoro porta più si rimette a posto con la lista piena: così sono dodici
  must(state, drop(state, 0))
  must(state, restock(shelf, 1))
  must(state, move(state, state.tasks.length - 1, 0))
  while (inHand(state).length === 0) pass(state, 0.1)
  must(state, drop(state, 0))
  for (let index = 0; state.tasks.length < 11; index++) must(state, build(put(state, [SHELF, 2 + index, 8, S], 'parcel')))
  must(state, work({ kind: 'putBack' }))
  assert.deepEqual([state.tasks.length, state.tasks[0].work.kind], [12, 'putBack'])
  sound(state)
})

test('ME-65: «Rimetti a posto» fa uscire solo il lavoro che portava quella merce; poi si passa al prossimo della lista (PA-128)', () => {
  const { state, a, shelf, says } = shop()
  put(state, ['storage-rack-small', 16, 2, S])
  must(state, restock(shelf, 1))
  must(state, build(a))
  must(state, work({ kind: 'store' }))
  while (inHand(state).length === 0) pass(state, 0.1)
  // si interrompe per montare: appoggia il collo accanto a sé, e il lavoro della merce resta quello (ME-65)
  must(state, move(state, 1, 0))
  assert.equal(says(), 'a penne store')
  while (ownerOf(state).gesture === null) pass(state, 0.1)
  assert.deepEqual([ownerOf(state).gesture!.kind, inHand(state)], ['build', ['24 penne d0']])
  must(state, work({ kind: 'putBack' }))
  assert.equal(says(), 'putBack a store')
  assert.deepEqual(order(state, work({ kind: 'putBack' })), no('work.listed'))
  while (state.tasks[0].work.kind === 'putBack') pass(state, 0.1)
  assert.deepEqual([atDock(state)[0], inHand(state), says()], [['penne', 24], [], 'a store'])
  assert.deepEqual(order(state, work({ kind: 'putBack' })), no('putBack.nothing'))
})

test('PA-128: se un altro lavoro passa davanti a «Rimetti a posto», il suo pulsante dice «In lista», come il comando', () => {
  const { state, a, shelf, says } = shop(), button = () => (readPage(state, { page: 'owner' }) as OwnerPage).can.putBack
  must(state, restock(shelf, 1))
  while (inHand(state).length === 0) pass(state, 0.1)
  assert.equal(button(), null)
  must(state, work({ kind: 'putBack' }))
  assert.deepEqual(button(), { code: 'impossible' }, 'lo sta già facendo: il pulsante non c’è')
  must(state, build(a))
  must(state, move(state, 1, 0))
  assert.equal(says(), 'a putBack')
  assert.deepEqual([button(), order(state, work({ kind: 'putBack' }))], [{ code: 'work.listed' }, no('work.listed')])
})

test('ME-65: il rifornimento interrotto da un montaggio riprende la merce che ha in mano, e la porta dove doveva', () => {
  const { state, a, shelf, says } = shop()
  must(state, restock(shelf, 1))
  while (inHand(state).length === 0) pass(state, 0.1)
  must(state, build(a))
  doNow(state)
  while (says() !== 'penne') pass(state, 0.1)
  assert.deepEqual([stage(state, a), inHand(state)], ['ready', ['24 penne d0']])
  while (state.tasks.length > 0) { assert.equal(ownerOf(state).gesture?.kind === 'take', false, 'non torna allo scarico'); pass(state, 0.1) }
  assert.deepEqual(onShelves(state, shelf), [['penne', 24]])
})

test('PA-34: «Servi» in attesa sta per ultimo, ce n’è uno solo, e si mette per primo o in nessun altro posto', () => {
  const { state, a, b, c, one, two, says } = shop()
  must(state, build(a))
  must(state, serve(one))
  must(state, build(b))
  assert.equal(says(), 'a b cassa 1', 'chi arriva dopo gli passa davanti')
  assert.deepEqual(order(state, serve(one)), no('work.listed'))
  must(state, serve(two))
  assert.equal(says(), 'a b cassa 2', 'prende il suo posto')
  // nessuno si trascina oltre, e lui non si trascina nel mezzo
  must(state, move(state, 0, null))
  assert.equal(says(), 'b a cassa 2')
  must(state, move(state, 1, 0))
  assert.deepEqual(order(state, move(state, 2, 1)), no('impossible'))
  // subito si può: gli altri aspettano, e quello che era in corso è il primo di loro (PA-128)
  must(state, move(state, 2, 0))
  assert.equal(says(), 'cassa 2 a b')
  assert.deepEqual(order(state, move(state, 0, null)), no('impossible'))
  pass(state, 30)
  assert.deepEqual([says(), ownerOf(state).gesture], ['cassa 2 a b', null], 'non finisce mai da solo')
  // un lavoro qualsiasi va per primo, e quel «Servi» è finito
  must(state, build(c))
  assert.equal(says(), 'c a b')
  // lo stesso se uno in attesa gli passa davanti
  must(state, serve(one))
  must(state, move(state, 3, 0))
  must(state, move(state, 2, 0))
  assert.equal(says(), 'a c b')
  // da solo, si serve un'altra cassa
  must(state, { do: 'owner.stop' })
  must(state, serve(one))
  must(state, serve(two))
  assert.equal(says(), 'cassa 2')
})

test('PA-128, SC-231: la ✕ toglie un lavoro solo; se era quello in corso tocca al prossimo, e se serviva ripartono gli altri', () => {
  const { state, a, b, c, one, says } = shop()
  for (const id of [a, b, c]) must(state, build(id))
  pass(state, 5)
  must(state, drop(state, 1))
  assert.deepEqual([says(), ownerOf(state).gesture?.kind], ['a c', 'build'])
  must(state, drop(state, 0))
  assert.deepEqual([says(), state.furniture.find(({ id }) => id === a)!.built], ['c', 5_000], 'il lavoro fatto resta sul pacco (CO-62)')
  must(state, serve(one))
  must(state, move(state, 1, 0))
  must(state, drop(state, 0))
  assert.equal(says(), 'c')
  pass(state, 25)
  assert.equal(stage(state, c), 'ready')
  assert.deepEqual(order(state, { do: 'owner.drop', task: 9_999 }), no('gone'))
})

test('PA-129: un lavoro in attesa si guarda quando tocca a lui; se non si può più fare si salta, e si passa al prossimo', () => {
  const { state, a, b, shelf, says } = shop()
  must(state, build(a))
  must(state, restock(shelf, 1))
  must(state, build(b))
  // non ha riservato niente, e nel frattempo il collo sparisce dallo scarico
  assert.equal(state.tasks[1].trip, null)
  state.dock[0] = null
  while (says().startsWith('a')) advance(state, state.now + 100)
  assert.equal(says(), 'b')
})

test('PA-129, CL-90: chi aspetta non ha ancora cominciato: una cassa apre quando tocca a «Servi», e chi era in fila a quella chiusa ci va', () => {
  const { state, a, one, two } = shop()
  put(state, ['storage-rack-small', 16, 2, S])
  const person = customerAt(state, 7, 9)
  goToCheckout(state, person)
  pass(state, 5)
  assert.equal(waitsAt(state, person), two, 'la più vicina, perché non è aperta nessuna')
  for (const its of [build(a), work({ kind: 'store' }), serve(one)]) must(state, its)
  const page = (): DockPage => readPage(state, { page: 'dock' }) as DockPage, isOpen = (): boolean => isServed(state, getById(state.furniture, one, 'la cassa'))
  assert.deepEqual([page().coming, page().can.store, isOpen()], [false, { code: 'work.listed' }, false])
  while (state.tasks.length > 2) { assert.equal(waitsAt(state, person), two); pass(state, 0.1) }
  assert.deepEqual([page().coming, page().can.store, isOpen()], [true, { code: 'impossible' }, false])
  while (state.tasks.length > 1) { assert.equal(waitsAt(state, person), two); pass(state, 0.1) }
  assert.equal(isOpen(), true)
  // ci va subito, molto prima che il proprietario arrivi
  pass(state, 0.1)
  assert.deepEqual(state.lines.map(({ checkout }) => checkout), [one])
})

test('SC-58: un pulsante che non c’è non compare nemmeno se quel lavoro è in lista, o se la lista è piena', () => {
  const { state, a, shelf } = shop(), all = work({ kind: 'restockProduct', product: 'penne' })
  const button = () => (readPage(state, { page: 'product', of: 'penne' }) as ProductPage).can.restock
  must(state, build(a))
  must(state, all)
  assert.deepEqual(button(), { code: 'work.listed' })
  // senza più un ripiano di penne non c'è niente da rifornire, e il lavoro in lista salterà quando tocca a lui
  must(state, { do: 'shelf.assign', furniture: shelf, shelves: [1], product: null })
  assert.deepEqual([button(), order(state, all)], [{ code: 'impossible' }, no('impossible')])
  for (let index = 0; state.tasks.length < 11; index++) must(state, build(put(state, [SHELF, 2 + index, 6, S], 'parcel')))
  must(state, drop(state, 1))
  must(state, build(put(state, [SHELF, 12, 6, S], 'parcel')))
  assert.deepEqual([state.tasks.length, button()], [11, { code: 'impossible' }])
  label(state, shelf, 'penne')
  assert.deepEqual(button(), { code: 'work.full' })
})

test('PA-129: un oggetto venduto porta via i lavori che lo aspettavano, e quello in corso; gli altri restano', () => {
  const { state, a, b, c, says } = shop(), sell = (furniture: Id): Command => ({ do: 'furniture.sell', furniture, value: 0 }), full = put(state, [SHELF, 12, 2, S])
  toShelf(state, full, 1, 'rice', 10)
  for (const command of [build(a), build(b), takeBack(full, 1), build(c)]) must(state, command)
  must(state, sell(b))
  must(state, { do: 'furniture.sell', furniture: full, value: 0 })
  assert.equal(says(), 'a c')
  must(state, sell(a))
  assert.equal(says(), 'c')
})

test('PA-129: «Fermati» e un clic sul pavimento svuotano la lista', () => {
  for (const command of [{ do: 'owner.stop' }, go(12, 11)] as const) {
    const { state, a, b, one } = shop()
    for (const its of [build(a), build(b), serve(one)]) must(state, its)
    must(state, command)
    assert.deepEqual(state.tasks, [])
  }
})

test('PA-129, PA-44, PA-94: in pausa la lista si riempie e si riordina, e chiusa e riaperta la partita va avanti uguale', () => {
  const play = (stops: boolean): string => {
    const { state: start, a, b, c, one, shelf } = shop()
    let state = start
    const save = (): void => { if (stops) state = reopened(state) }
    must(state, { do: 'time.pause', on: true })
    for (const its of [build(a), restock(shelf, 1), build(b), serve(one)]) { must(state, its); save() }
    must(state, move(state, 1, 0))
    must(state, { do: 'time.pause', on: false })
    for (let step = 0; step < 900; step++) {
      advance(state, state.now + 100)
      if (step === 100) must(state, move(state, 1, 0))
      if (step === 200) must(state, build(c))
      if (step % 7 === 0) save()
    }
    sound(state)
    assert.deepEqual([a, b, c].map((id) => stage(state, id)), ['ready', 'ready', 'ready'])
    return fingerprint(state)
  }
  assert.equal(play(true), play(false))
})

test('PA-128: la lista è solo del proprietario: quella di un altro non si mescola con la sua, e non si tocca con i suoi comandi', () => {
  const { state, a, b, c } = shop(), other = enter(state, { kind: 'employee', look: 1, wardrobe: 1, cell: cellNumber(at(12, 9)), facing: 0 })
  giveTask(state, other, { kind: 'build', furniture: c } satisfies OwnerWork)
  must(state, build(a))
  must(state, build(b))
  const his = state.tasks.find(({ who }) => who === other.id)!
  assert.deepEqual((readPage(state, { page: 'tasks' }) as TasksPage).tasks.map(({ id }) => id), state.tasks.filter(({ who }) => who !== other.id).map(({ id }) => id))
  assert.deepEqual(apply(state, { do: 'owner.drop', task: his.id }), no('gone'))
  assert.deepEqual(apply(state, { do: 'owner.sort', task: his.id, before: null }), no('gone'))
  must(state, { do: 'owner.stop' })
  assert.deepEqual(state.tasks, [his])
})
