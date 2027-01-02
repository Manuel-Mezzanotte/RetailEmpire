import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, CannotOpen, check, FORMAT, fingerprint, pack, snapshot, summaryOf, takeFrame, unpack, type SavedGame, type State } from '../../src/rules'
import { canonical } from '../../src/rules/saves/canonical'
import { columns, rows } from '../../src/rules/saves/columns'
import { byKind, either, list, maybe, object, oneOf, pair, such, text, whole, type Shape } from '../../src/rules/saves/shape'
import { openNow } from '../../src/rules/hours/opening'
import { gaveUp } from '../../src/rules/money/days'
import { pay } from '../../src/rules/money/pay'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import type { ArticleState, PartyState, VisitState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { PriceMoment, ShelfMoment } from '../../src/shared/pages/account'
import { BusyShop } from './busy'
import { label } from './errands'
import { E, S, put, shopWith } from './placing'
import { at, go, must, newShop, pass, sound } from './shop'
import { onTheWay, toDock, toShelf } from './stock'

/** Il file scritto e riletto: passa da un testo vero, come farà il processo dei salvataggi. */
const file = (state: State): SavedGame => JSON.parse(JSON.stringify(pack(state)))
const reopen = (state: State): State => unpack(file(state))
const why = (saved: SavedGame): string => { try { unpack(saved); return 'aperta' } catch (error) { assert.ok(error instanceof CannotOpen); return error.why } }

test('una partita fermata a metà, scritta, riletta e continuata è uguale a quella mai fermata (PA-94)', () => {
  const moves: readonly (readonly [number, Command])[] = [[0, go(2, 3)], [5, go(16, 9)], [30, go(14, 18)], [900, go(3, 4)], [1_030, go(18, 5)]]
  const play = (state: State, until: number, stopEvery: number): State => {
    const start = 7 * 60_000
    for (let minute = 0; minute < until; minute++) {
      for (const [when, command] of moves) if (when === minute) assert.deepEqual(apply(state, command), { ok: true })
      // a metà del minuto, quindi quasi sempre in mezzo a un passo, si chiude e si riapre
      advance(state, start + minute * 1_000 + 500)
      if (stopEvery > 0 && minute % stopEvery === 0) state = reopen(state)
      advance(state, start + (minute + 1) * 1_000)
    }
    return state
  }
  const never = play(newShop(), 1_100, 0)
  sound(never)
  for (const every of [1, 3, 7, 1_031]) assert.equal(fingerprint(play(newShop(), 1_100, every)), fingerprint(never), `riaperta ogni ${every} minuti`)
})

test('PA-48: riaperta a metà di un passo, si vede uguale; ma è in pausa, anche se prima non lo era', () => {
  const state = newShop()
  apply(state, { do: 'time.pause', on: false })
  apply(state, go(2, 3))
  pass(state, 1)
  const again = reopen(state)
  assert.deepEqual(snapshot(again), { ...snapshot(state), paused: true })
  assert.equal(snapshot(state).paused, false)
  // la pausa non è della partita: con e senza, l'impronta è la stessa
  assert.equal(fingerprint(again), fingerprint(state))
})

test('l’impronta cambia se cambia una cosa sola, e non dipende dall’ordine in cui sono scritte le chiavi', () => {
  const state = newShop(), before = fingerprint(state)
  assert.match(before, /^[0-9a-f]{8}$/)
  assert.equal(fingerprint(newShop()), before)
  const mixed = Object.fromEntries(Object.entries(state).reverse()) as unknown as State
  assert.equal(fingerprint(mixed), before)
  state.money.balance += 1
  assert.notEqual(fingerprint(state), before)
})

test('le novità che aspettano la vista non contano nell’impronta: una partita guardata e una saltata sono uguali', () => {
  const [seen, skipped] = [newShop(), newShop()]
  for (const state of [seen, skipped]) apply(state, go(2, 3))
  for (let i = 0; i < 50; i++) { advance(seen, seen.now + 100); takeFrame(seen); snapshot(seen) }
  advance(skipped, skipped.now + 5_000)
  assert.equal(fingerprint(seen), fingerprint(skipped))
})

test('ciò che un file non sa scrivere ferma tutto, e dice dov’è', () => {
  const wrong: readonly (readonly [unknown, RegExp])[] = [
    [Infinity, /stato\.a\.b\[1\]: Infinity non si può salvare/], [Number.NaN, /NaN/], [-0, /−0/], [undefined, /undefined/], [0.1, /0\.1/],
    [new Map(), /non è semplice/], [new Date(0), /non è semplice/], [() => 0, /function/], [2 ** 60, /1152921504606847000/],
  ]
  for (const [value, message] of wrong) assert.throws(() => canonical({ a: { b: [1, value] } }), message)
  assert.throws(() => canonical(Array.from({ length: 3 }, (_, i) => (i === 1 ? undefined : i))), /stato\[1\]: undefined/, 'anche dentro un elenco')
  assert.equal(canonical({ b: [1, null, 'è'], a: true }), '{"a":true,"b":[1,null,"è"]}')
})

test('salvataggi, 2: ciò che un file non sa scrivere ferma il salvataggio, ovunque sia, e dice dov’è', () => {
  const state = newShop()
  const wrong: readonly (readonly [unknown, RegExp])[] = [
    [Number.NaN, /NaN/], [Infinity, /Infinity/], [0.5, /0\.5/], [-0, /−0/], [2 ** 60, /1152921504606847000/], [undefined, /undefined/],
    [new Map([[1, 2]]), /non è semplice/], [new Date(0), /non è semplice/], [() => 0, /function/],
  ]
  for (const [value, message] of wrong) {
    // da sola, in un elenco, in una riga di una tabella, in una riga diversa dalle altre
    for (const [where, bad] of [
      ['a', { a: value }], ['a[1]', { a: [1, value] }], ['a[1].b', { a: [{ b: 1 }, { b: value }] }], ['a[1].c.d', { a: [{ b: 1 }, { c: { d: value } }] }],
    ] as const) assert.throws(() => columns(bad), (error: Error) => message.test(error.message) && error.message.includes(`stato.${where}:`), where)
  }
  // anche il buco di un elenco è un `undefined`: in una tabella di numeri, in una di nomi, fra valori sciolti
  for (const value of [{ b: 1 }, { b: 'uno' }, 1, 'uno']) {
    const holes: unknown[] = [value]
    holes[2] = value
    assert.throws(() => columns({ a: holes }), /stato\.a\[1\]: undefined/, JSON.stringify(value))
  }
  state.growth.xp = Number.NaN
  assert.throws(() => pack(state), /stato\.growth\.xp: NaN non si può salvare/)
})

test('le tabelle si scrivono per colonne, e ogni nome una volta sola', () => {
  const state = { shelves: [{ product: 'fresh-milk', units: 8 }, { product: 'yogurt', units: 3 }, { product: 'fresh-milk', units: 0 }] }
  assert.deepEqual(columns(state), { names: ['fresh-milk', 'yogurt'], state: { shelves: { n: 3, 'product*': [0, 1, 0], units: [8, 3, 0] } } })
})

test('ciò che si scrive per colonne si rilegge uguale: elenchi vuoti, righe diverse, tabelle dentro tabelle, nomi che mancano', () => {
  const values: readonly unknown[] = [
    [], {}, { a: [] }, [{ a: 1 }, { b: 1 }], [{ a: 1 }, null], [null, null], [{}, {}], [[1, 2], [3]], ['uno', 'due'],
    [{ name: 'uno' }, { name: null }], [{ name: null }, { name: null }], [{ mixed: 'uno' }, { mixed: 2 }],
    [{ place: { col: 1, row: 2 }, shelves: [{ units: 1 }] }, { place: { col: 3, row: 4 }, shelves: [] }],
    [{ at: { side: 'north' } }, { at: { side: 'west' } }], [{ at: null }, { at: { side: 'west' } }], { deep: [{ rows: [{ x: [{ y: 1 }] }] }] },
  ]
  for (const value of values) assert.deepEqual(rows(JSON.parse(JSON.stringify(columns(value)))), value, JSON.stringify(value))
  // due nomi sono delle tabelle: usarli nello stato renderebbe il file ambiguo
  for (const value of [{ n: 1 }, { 'a*': 1 }, [{ n: 1 }], [{ 'a*': 1 }]]) assert.throws(() => columns(value), /è un nome delle tabelle/)
  // quante righe sono lo dicono le colonne: senza nemmeno una, un numero qualsiasi ne farebbe altrettante, vuote
  assert.throws(() => rows({ names: [], state: { n: 3 } }), /nessuna colonna/)
})

test('una partita rovinata, o di una versione più nuova, non si apre (PA-119)', () => {
  const state = newShop()
  pay(state, { kind: 'furniture', amount: -3_000, about: 'wall-shelf-small' })
  const good = file(state)
  assert.equal(why(good), 'aperta')
  assert.equal(good.format, FORMAT)
  assert.equal(why({ ...good, format: FORMAT + 1 }), 'newer')
  for (const [name, bad] of Object.entries({
    'senza formato': { ...good, format: undefined }, 'formato zero': { ...good, format: 0 },
    'il saldo non torna': { ...good, totals: { ...good.totals, balance: 150_000 } },
    'i pezzi non tornano': { ...good, totals: { ...good.totals, units: 1 } },
    'il contatore non torna': { ...good, totals: { ...good.totals, nextId: 1 } },
    'gli XP non tornano': { ...good, totals: { ...good.totals, xp: 5 } },
    'è un’altra partita': { ...good, game: 'altra' },
    'manca un nome': { ...good, names: good.names.slice(0, 2) },
    'manca lo stato': { ...good, state: {} },
    'manca un pezzo dello stato': { ...good, state: { ...(good.state as object), money: undefined } },
  })) assert.equal(why(bad as SavedGame), 'broken', name)
})

/** Una partita in cui c'è di tutto: di ogni elenco almeno una riga, e ogni voce che può essere `null` una volta lo è e una volta no. */
function fullGame(): State {
  const busy = new BusyShop(newShop(), 7), { state } = busy
  for (let i = 0; i < 2_000; i++) busy.step()
  // un pacco che deve ancora arrivare, il proprietario a metà di un montaggio, e un avviso che dice che cosa è fermo
  while (ownerOf(state).gesture?.kind !== 'build' || !state.furniture.some((piece) => piece.state === 'ghost') || !state.notices.some(({ data }) => 'stops' in data)) busy.step()
  pay(state, { kind: 'goods', about: state.furniture[0].id, lines: [], transport: 100 })
  state.plan.lots.push(1)
  state.plan.floorTints.push({ cell: cellNumber(at(3, 3)), tint: 5 })
  state.plan.wallTints.push({ edge: { ...at(3, 1), side: 'north' }, tints: [null, 5] })
  // due clienti, uno che ha prenotato un posto e uno che non cerca più niente; la spesa non torna da nessuna parte (ME-07 vale per chi lavora)
  const list: ArticleState[] = [{ product: 'rice', units: 1, matters: 'essential', went: 'taken' }, { product: 'salt', units: 1, matters: 'optional', went: null }], taken = [{ product: 'rice', units: 1, price: 300 }]
  // le fotografie: di un ripiano vuoto, di un prodotto che non ne ha uno, di un prezzo, o nessuna (CL-99)
  const shelf: ShelfMoment = { at: 5_000, shelf: { furniture: { id: 60, model: 'wall-shelf-small', number: 2 }, shelf: 1 }, inStockroom: 3, atDock: 0, owner: { code: 'owner.restock', product: 'rice' } }
  const price: PriceMoment = { at: 5_000, price: 300, most: 280 }
  const noShelf: ShelfMoment = { ...shelf, shelf: null, owner: { code: 'owner.idle' } }
  for (const [product, moment] of [['rice', shelf], ['salt', noShelf], ['sugar', null]] as const) gaveUp(state, { cause: 'missing', product, lost: 300, moment })
  for (const [product, moment] of [['rice', price], ['salt', null]] as const) gaveUp(state, { cause: 'price', product, lost: 300, moment })
  // e una di prima che si contasse quanto valeva
  const { causes } = state.money.days[state.money.days.length - 1]
  causes[2] = { ...causes[2], lost: null }
  // un gruppo già entrato, uno che ha pagato, uno ancora per strada, e due passanti di una partita cominciata nella fase 1
  const party: PartyState = { people: 2, travel: 'foot', budget: 4_000, carrier: 'hand', errand: null, came: 1_000, entered: 2_000, paid: null, joined: null, out: null }
  const past = { people: 2, travel: 'foot' as const, budget: 4_000, carrier: 'hand' as const, came: 1_000, paid: null, joined: null, out: null, swaps: [], impulse: null, lacked: [], browse: null, thoughts: [{ at: 2_000, thought: { is: 'foundAll' as const } }] }
  const still = { swap: null, swaps: [], impulse: null, lacked: [], browse: null, thoughts: [] }
  // di uno cerca un simile, e ha in mente un acquisto d'impulso; le penne gli mancavano davanti a un ripiano, il sale non ne aveva uno
  const lack = { product: 'penne', units: 3, price: 110, at: 5_000, shelf: shelf.shelf }
  const visits: readonly VisitState[] = [
    { group: 3, day: 1, party: { ...party, errand: 'basket' }, list: [...list, { product: 'penne', units: 3, matters: 'normal', went: 'missing' }], taken, aim: { furniture: state.furniture[60].id, shelf: 1, product: 'salt' }, ...still, swap: 'penne', impulse: 'chocolate', lacked: [lack, { ...lack, product: 'flour', shelf: null }], thoughts: [{ at: 2_000, thought: { is: 'wantsBasket' } }, { at: 5_000, thought: { is: 'notFound', product: 'penne' } }], moment: shelf, leaving: false },
    { group: 4, day: 1, party: null, list, taken, aim: { furniture: state.furniture[60].id, shelf: 1, product: 'salt' }, ...still, moment: noShelf, leaving: false },
    { group: 5, day: 1, party: { ...party, people: 1, paid: 3_000, joined: 2_500, out: 3_500 }, list: [], taken: [], aim: null, ...still, moment: price, leaving: true },
    { group: 6, day: 1, party: null, list: [], taken: [], aim: null, ...still, moment: null, leaving: true },
    // uno che non trova niente di ciò che cercava, e ha già guardato un ripiano
    { group: 10, day: 1, party, list, taken: [], aim: null, ...still, browse: { at: 5_000, sold: ['rice'], seen: [{ furniture: state.furniture[60].id, shelf: 1 }], gaveUp: null }, moment: null, leaving: false },
    { group: 11, day: 1, party, list, taken: [], aim: null, ...still, browse: { at: 5_000, sold: ['rice'], seen: [], gaveUp: 6_000 }, moment: null, leaving: true },
    { group: 7, day: 1, party: { ...party, entered: null }, list: [], taken: [], aim: null, ...still, moment: null, leaving: true },
  ]
  for (const visit of visits) {
    const customer = enter(state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(at(4, 4)), facing: 0, visit })
    customer.goods.push(...visit.taken.map(({ product, units }) => ({ product, units, home: null })))
    setWake(state, 'person', customer, state.now + 60_000)
  }
  // ciò che resta delle visite finite: di chi ha comprato, e di chi è uscito senza niente (CL-132)
  state.groups.push({ id: 8, wardrobe: 1, visits: 3, first: 1, last: 1, days: 1, spent: 600, departments: [{ department: 'dept-pantry', units: 2 }], recent: ['rice'] })
  state.history.visits.push({ ...past, paid: 3_000, joined: 2_500, out: 3_500, entered: 2_000, id: state.nextId++, look: 5, wardrobe: 1, group: 8, day: 1, left: 4_000, list, taken, swaps: [{ product: 'salt', instead: 'sugar' }], impulse: 'chocolate', lacked: [lack, { ...lack, product: 'salt', shelf: null }], moment: null })
  for (const moment of [shelf, noShelf, price]) state.history.visits.push({ ...past, entered: 2_000, id: state.nextId++, look: 5, wardrobe: 1, group: 9, day: 1, left: 4_000, list, taken: [], moment, browse: moment === shelf ? null : { at: 2_000, sold: ['rice'], seen: [], gaveUp: moment === noShelf ? 3_000 : null } })
  return state
}
/** Un rifornimento, dal clic in poi: le penne sono un po' allo scarico e un po' in magazzino, e poi c'è il riso. */
function stocking(): readonly State[] {
  const state = shopWith(['wall-shelf-large', 2, 2, S], ['wall-shelf-small', 5, 2, S], ['storage-rack-small', 16, 2, S]), [large, small, rack] = state.furniture.slice(-3).map(({ id }) => id)
  label(state, large, 'penne')
  label(state, small, 'penne')
  toDock(state, 0, 'penne', 5)
  toShelf(state, rack, 1, 'penne', 40)
  must(state, { do: 'owner.work', work: { kind: 'restockProduct', product: 'penne' } })
  // e un altro che aspetta (PA-128)
  must(state, { do: 'owner.work', work: { kind: 'store' } })
  const seen: State[] = [], owner = ownerOf(state)
  let doing: unknown = null
  while (state.tasks.length > 0 && seen.length < 4) {
    if (owner.gesture !== doing || seen.length === 0) seen.push(structuredClone(state))
    doing = owner.gesture
    advance(state, state.now + 100)
  }
  return seen
}
type Holder = Record<string, unknown>
/** Ogni voce di un valore, con ciò che la contiene. `kind` è uguale per tutte le righe di un elenco: `.people[].goal`. */
function* entriesOf(value: unknown, kind = ''): Generator<{ readonly kind: string; readonly holder: Holder; readonly key: string }> {
  if (typeof value !== 'object' || value === null) return
  for (const key of Object.keys(value)) {
    const inside = kind + (Array.isArray(value) ? '[]' : `.${key}`)
    yield { kind: inside, holder: value as Holder, key }
    yield* entriesOf((value as Holder)[key], inside)
  }
}
const typeOf = (value: unknown): string => (value === null ? 'niente' : Array.isArray(value) ? 'elenco' : typeof value)
const SAMPLES: readonly unknown[] = [5, 'una parola', true, null, [], {}]

test('salvataggi, 3: una partita a cui manca una voce qualsiasi, o che ne ha una di un altro tipo, non si apre (PA-119)', () => {
  const ordered = newShop(), waiting = newShop(), working = newShop()
  openNow(working)
  onTheWay(ordered, 60, [['rice', 10]])
  // allo scarico ci stanno sei colli: il settimo aspetta sul camion
  advance(waiting, onTheWay(waiting, 30, [['rice', 70]]).arrives)
  // le più piccole per prime: si rovina la prima che ha quella voce
  const games = [newShop(), ordered, waiting, working, ...stocking(), fullGame()].map((state) => ({ state, good: file(state) }))
  for (const { good } of games) assert.equal(why(good), 'aperta')
  /** Di ogni voce, quali tipi ha in una partita vera. Nessun elenco scritto a mano: una voce nuova dello stato entra qui da sola. */
  const seen = new Map<string, Set<string>>()
  for (const { state } of games) for (const { kind, holder, key } of entriesOf(state)) seen.set(kind, (seen.get(kind) ?? new Set()).add(typeOf(holder[key])))
  assert.ok(seen.size > 100, `voci: ${seen.size}`)
  const opened: string[] = []
  /** Rovina la prima voce di quel nome, in una copia della prima partita che ce l'ha, e prova ad aprirla. */
  const tryWith = (kind: string, what: string, spoil: (holder: Holder, key: string) => void): void => {
    const { state, good } = games.find((game) => entriesOf(game.state).some((entry) => entry.kind === kind))!, copy = structuredClone(state)
    for (const entry of entriesOf(copy)) if (entry.kind === kind) { spoil(entry.holder, entry.key); break }
    try {
      unpack({ ...good, ...columns(copy) })
      opened.push(`${kind}: ${what}`)
    } catch (error) {
      // se ne accorge chi guarda le voci, non un errore qualsiasi più avanti
      if (!(error instanceof CannotOpen && error.why === 'broken' && error.message.includes('stato'))) opened.push(`${kind}: ${what} → ${String(error)}`)
    }
  }
  for (const [kind, types] of seen) {
    if (!kind.endsWith('[]')) tryWith(kind, 'manca', (holder, key) => { delete holder[key] })
    for (const sample of SAMPLES) if (!types.has(typeOf(sample))) tryWith(kind, `è ${JSON.stringify(sample)}`, (holder, key) => { holder[key] = sample })
  }
  // chi non dice che cosa è fermo non è urgente: così sono gli avvisi salvati prima che lo si scrivesse, e al primo sguardo si aggiornano
  assert.deepEqual(opened, ['.notices[].data.stops: manca'])
})

test('salvataggi, 3: con una voce di troppo, una parola che non esiste o un arredo che non è più nel catalogo la partita non si apre (PA-119)', () => {
  const state = fullGame(), good = file(state)
  const with_ = (spoil: (copy: State) => void): string => { const copy = structuredClone(state); spoil(copy); return why({ ...good, ...columns(copy) }) }
  const shelf = state.furniture.findIndex(({ shelves }) => shelves.length > 1)
  assert.equal(with_(() => {}), 'aperta')
  for (const [what, spoil] of Object.entries<(copy: State) => void>({
    'una voce in più': (copy) => { Object.assign(copy.money, { loan: 0 }) },
    'un modello che non c’è': (copy) => { Object.assign(copy.furniture[0], { model: 'wall-shelf-tiny' }) },
    'un modello con altri ripiani': (copy) => { Object.assign(copy.furniture[shelf], { model: 'wall-shelf-small' }) },
    'un prodotto che non c’è': (copy) => { copy.history.goods[0] = { ...copy.history.goods[0], product: 'moon-cheese' } },
    'uno stato che non c’è': (copy) => { Object.assign(copy.furniture[0], { state: 'broken' }) },
    'un verso che non c’è': (copy) => { Object.assign(copy.people[0], { facing: 4 }) },
    'tre tinte su un muro': (copy) => { (copy.plan.wallTints[0].tints as unknown[]).push(1) },
    'un incarico che non c’è': (copy) => { Object.assign(copy.tasks[0], { work: { kind: 'dance' } }) },
    'un incarico con i dati di un altro': (copy) => { Object.assign(copy.tasks[0], { work: { kind: 'restock', furniture: 54 } }) },
  })) assert.equal(with_(spoil), 'broken', what)
})

test('salvataggi, 3: chi ha salvato quando i minuti del gioco erano altri riapre la partita, e finisce ciò che aveva cominciato (PA-119)', () => {
  /** Il proprietario va a montare uno scaffale, e un altro arredo è in viaggio: a metà di un passo, e a metà del montaggio. */
  const shop = (building: boolean): { state: State; parcel: number; ghost: number } => {
    const state = newShop(), parcel = put(state, ['wall-shelf-small', 5, 2, S], 'parcel')
    const ghost = must(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...at(8, 2), facing: S }, cost: 15_000 })
    must(state, { do: 'owner.work', work: { kind: 'build', furniture: parcel } })
    pass(state, building ? 8 : 1)
    assert.equal(ownerOf(state).gesture !== null, building)
    return { state, parcel, ghost }
  }
  const pieceOf = ({ furniture }: State, id: number) => furniture.find((piece) => piece.id === id)!
  // com'era scritta da un gioco in cui quella cosa durava di più: tutto il resto è uguale
  for (const [what, building, slower] of [
    ['un passo durava un decimo di minuto di più', false, (state) => { ownerOf(state).wake! += 100 }],
    ['montarlo durava dieci minuti di più', true, (state) => { ownerOf(state).wake! += 10_000 }],
    ['montarlo durava di più, e ne aveva già fatto più di quanto basta oggi', false, (state, { parcel }) => { pieceOf(state, parcel).built = 16_000 }],
    ['la consegna durava un’ora di più', false, (state, { ghost }) => { pieceOf(state, ghost).wake! += 60_000 }],
  ] as readonly (readonly [string, boolean, (state: State, shop: { parcel: number; ghost: number }) => void])[]) {
    const { state, ...rest } = shop(building)
    slower(state, rest)
    const again = reopen(state)
    advance(again, again.now + 3 * 60_000)
    assert.deepEqual([pieceOf(again, rest.parcel).state, pieceOf(again, rest.ghost).state, check(again)], ['ready', 'parcel', []], what)
  }
  // e a negozio aperto il prossimo cliente può arrivare in un minuto in cui oggi non arriverebbe nessuno
  const open = shopWith(['wall-shelf-small', 5, 2, S])
  toShelf(open, put(open, ['checkout-compact', 9, 9, E]), 1, 'paper-bags', 50)
  openNow(open)
  open.visits.wake! += 777
  const again = reopen(open)
  advance(again, 12 * 60_000)
  assert.deepEqual([check(again), again.visits.order > 5], [[], true], 'e poi ne arrivano altri, ai loro minuti')
  // più in là di un giorno invece non finirebbe mai: quella non si apre
  const { state, ghost } = shop(false)
  pieceOf(state, ghost).wake! += 1_440_000
  assert.equal(why(file(state)), 'broken')
})

test('la forma dello stato non si può scrivere a metà: con una voce in meno, in più o diversa il progetto non si compila', () => {
  interface Thing { a: number; readonly b: string | null; c: ('x' | 'y')[]; readonly d: [number, number] }
  const thing: Shape<Thing> = object<Thing>({ a: whole, b: maybe(text), c: list(oneOf('x', 'y')), d: pair(whole) })
  // @ts-expect-error manca una voce
  object<Thing>({ a: whole, b: maybe(text), c: list(oneOf('x', 'y')) })
  // @ts-expect-error ce n'è una in più
  object<Thing>({ a: whole, b: maybe(text), c: list(oneOf('x', 'y')), d: pair(whole), e: whole })
  // @ts-expect-error è di un altro tipo
  object<Thing>({ a: text, b: maybe(text), c: list(oneOf('x', 'y')), d: pair(whole) })
  // @ts-expect-error può mancare, e qui non è detto
  object<Thing>({ a: whole, b: text, c: list(oneOf('x', 'y')), d: pair(whole) })
  // @ts-expect-error non può mancare, e qui è detto di sì
  object<Thing>({ a: maybe(whole), b: maybe(text), c: list(oneOf('x', 'y')), d: pair(whole) })
  // @ts-expect-error manca una parola
  object<Thing>({ a: whole, b: maybe(text), c: list(oneOf('x')), d: pair(whole) })
  // @ts-expect-error sono due, non un elenco
  object<Thing>({ a: whole, b: maybe(text), c: list(oneOf('x', 'y')), d: list(whole) })
  assert.equal(thing({ a: 1, b: null, c: ['x'], d: [1, 2] }), null)
  for (const [bad, says] of [
    [5, ' non è un oggetto'], [[], ' non è un oggetto'], [{ a: 1, b: null, c: ['x'] }, '.d manca'], [{ a: 1.5, b: null, c: ['x'], d: [1, 2] }, '.a non è un numero intero'],
    [{ a: 1, b: 2, c: ['x'], d: [1, 2] }, '.b non è un testo'], [{ a: 1, b: null, c: ['x', 'z'], d: [1, 2] }, '.c[1] non è fra x, y'],
    [{ a: 1, b: null, c: 'x', d: [1, 2] }, '.c non è un elenco'], [{ a: 1, b: null, c: [], d: [1] }, '.d non sono due'], [{ a: 1, b: null, c: [], d: [1, 2], e: 5 }, '.e è di troppo'],
  ] as const) assert.equal(thing(bad), says)

  // ciò che ha più forme: quale sia lo dice `kind`, e ce ne vuole una per ogni parola
  type Dig = { readonly kind: 'dig'; readonly depth: number }
  type Rest = { readonly kind: 'rest' }
  const dig = object<Dig>({ kind: oneOf('dig'), depth: whole }), rest = object<Rest>({ kind: oneOf('rest') }), job: Shape<Dig | Rest> = byKind<Dig | Rest>({ dig, rest })
  // @ts-expect-error manca una parola
  byKind<Dig | Rest>({ dig })
  // @ts-expect-error ce n'è una in più
  byKind<Dig | Rest>({ dig, rest, swim: rest })
  // @ts-expect-error è la forma di un'altra parola
  byKind<Dig | Rest>({ dig: rest, rest })
  assert.deepEqual([job({ kind: 'dig', depth: 2 }), job({ kind: 'rest' })], [null, null])
  assert.deepEqual([job({ kind: 'dig' }), job({ kind: 'rest', depth: 2 }), job({ kind: 'swim' }), job({}), job(5)],
    ['.depth manca', '.depth è di troppo', '.kind non è fra dig, rest', '.kind non è fra dig, rest', ' non è un oggetto'])
})

test('una voce in più rovina un file ma non una mossa, a qualunque profondità sia; una che manca rovina tutti e due', () => {
  interface Box { readonly a: number }
  const box = object<Box>({ a: whole }), more = { a: 1, more: 2 }, less = { more: 2 }
  const kinds = byKind<{ readonly kind: 'dig'; readonly a: number }>({ dig: object({ kind: oneOf('dig'), a: whole }) })
  for (const [name, shape, put] of [
    ['da sola', box, (one) => one], ['maybe', maybe(box), (one) => one], ['either, la prima', either(box, whole), (one) => one], ['either, la seconda', either(whole, box), (one) => one],
    ['such', such(box, () => null), (one) => one], ['list', list(box), (one) => [one]], ['pair', pair(box), (one) => [one, one]],
    ['object', object<{ in: Box }>({ in: box }), (one) => ({ in: one })], ['byKind', kinds, (one) => ({ kind: 'dig', ...one })],
  ] as const satisfies readonly (readonly [string, (value: unknown, loose?: boolean) => string | null, (one: object) => unknown])[]) {
    assert.match(shape(put(more)) ?? '', /più|troppo|numero/, `${name}: in un file`)
    assert.equal(shape(put(more), true), null, `${name}: in una mossa`)
    assert.notEqual(shape(put(less), true), null, `${name}: ne manca una`)
  }
})

test('ciò che si legge su uno slot (PA-87)', () => {
  const state = newShop()
  pay(state, { kind: 'furniture', amount: -3_000, about: 'wall-shelf-small' })
  assert.deepEqual(summaryOf(state), { shop: 'Da Marta', symbol: 3, main: 24, second: 9, now: 420_000, balance: 147_000, level: 1, format: FORMAT })
})

test('una partita appena cominciata pesa poco: quasi tutto è marciapiede', () => {
  const { length } = JSON.stringify(pack(newShop()))
  assert.ok(length < 8_000, `${length} caratteri`)
})

test('i posti dei messaggi, riaprendo, si danno in ordine di id', () => {
  const state = newShop()
  for (let i = 0; i < 3; i++) {
    const customer = enter(state, { kind: 'customer', look: i, wardrobe: 1, cell: cellNumber(at(5 + i, 5)), facing: 0 })
    customer.wake = state.now + 60_000
    customer.order = state.nextOrder++
  }
  assert.deepEqual(snapshot(reopen(state)).people.map(({ who, person }) => [who, person.id]), [[0, 53], [1, 54], [2, 55], [3, 56]])
})
