// I controlli sempre accesi (docs/tecnica/regole.md, 12): ognuno deve accorgersi del suo guasto. Qui i guasti si fanno apposta, a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, check, type State } from '../../src/rules'
import { moveUnits } from '../../src/rules/goods/move'
import { pay } from '../../src/rules/money/pay'
import { enter } from '../../src/rules/people/people'
import { addFurniture } from '../../src/rules/plan/furniture'
import { planOf } from '../../src/rules/plan/plan'
import { newId, type LedgerRow, type NoticeState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type Facing } from '../../src/shared/basics'
import { line, receipt } from './sales'
import { at, go, newShop, order, pass, sound } from './shop'
import { onTheWay, toDock, toShelf } from './stock'

/** Un negozio con un po' di tutto: un ripiano con 6 bottiglie, un collo da 24, un cliente, un incasso, il proprietario che cammina. */
function smallShop() {
  const state = newShop()
  const shelf = addFurniture(state, { model: 'fridge-single-door', place: { ...at(5, 2), facing: 2 }, paid: 45_000, state: 'ready' })
  const milk = 'fresh-milk', { id, goods } = onTheWay(state, 120, [[milk, 48]])
  moveUnits(state, { product: milk, units: 24, from: { at: 'inTransit', delivery: id }, to: { at: 'atDock', crate: 0 } })
  moveUnits(state, { product: milk, units: 24, from: { at: 'inTransit', delivery: id }, to: { at: 'atDock', crate: 1 } })
  moveUnits(state, { product: milk, units: 6, from: { at: 'atDock', crate: 1 }, to: { at: 'carried', person: state.people[0].id } })
  moveUnits(state, { product: milk, units: 6, from: { at: 'carried', person: state.people[0].id }, to: { at: 'onShelf', furniture: shelf.id, shelf: 1 } })
  pay(state, { kind: 'goods', about: id, lines: [line(milk, 48, 60)], transport: 500 })
  order(state, go(2, 3))
  advance(state, state.now + 100)
  sound(state)
  return { state, shelf, owner: state.people[0], line: goods }
}
/** Di quali regole si lamenta. */
const found = (state: State): string[] => [...new Set(check(state).map(({ rule }) => rule))]
const breaks = (what: string, rules: readonly string[], spoil: (shop: ReturnType<typeof smallShop>) => void): void => {
  const shop = smallShop()
  spoil(shop)
  assert.deepEqual(found(shop.state), rules, what)
}

test('un controllo sulla merce si accorge di ogni pezzo sparito, raddoppiato o fuori posto', () => {
  breaks('una bottiglia in più su un ripiano', ['ME-02'], ({ shelf }) => { shelf.shelves[0].units++ })
  breaks('una bottiglia in meno in un collo', ['ME-02'], ({ state }) => { state.dock[0]!.units-- })
  breaks('una vendita contata due volte', ['ME-02', 'SO-34'], ({ state }) => { state.history.goods[0].sold++ })
  breaks('pezzi usciti senza uno scontrino', ['SO-34'], ({ state }) => { state.dock[0]!.units -= 3; state.history.goods[0].sold += 3 })
  breaks('uno scontrino con dei pezzi che sono ancora qui', ['SO-34'], ({ state }) => { pay(state, { kind: 'sale', lines: [line('fresh-milk', 1)], bags: 0 }) })
  breaks('una busta uscita con nessuno', ['SO-34'], ({ state }) => {
    receipt(state, [line('rice', 1)], 1)
    const bags = state.history.goods.find(({ product }) => product === 'paper-bags')!
    bags.bought++
    bags.sold++
  })
  breaks('venduti oggi più di quanti ne sono mai usciti', ['ME-09'], ({ state }) => { state.history.goods[0].today++ })
  breaks('venduti oggi sotto zero', ['ME-09'], ({ state }) => { state.history.goods[0].today-- })
  breaks('pezzi che nessuno ha comprato', ['ME-02'], ({ line }) => { line.push({ product: 'butter', units: 1 }) })
  breaks('un ripiano troppo pieno: ci stanno 8 bottiglie', ['ME-15'], ({ state, shelf }) => { shelf.shelves[0].units = 9; state.dock[1]!.units -= 3 })
  breaks('un ripiano senza prodotto, con dei pezzi', ['ME-02', 'ME-15'], ({ shelf }) => { shelf.shelves[0].product = null })
  breaks('un ripiano con un prodotto e nessun pezzo', ['ME-15'], ({ shelf }) => { shelf.shelves[1].product = 'fresh-milk' })
  breaks('un collo con più di 24 bottiglie', ['ME-43'], ({ state, shelf }) => { state.dock[0]!.units = 25; shelf.shelves[0].units-- })
  // ciò che la posa della merce non lascia fare: qualcuno l'ha messa lì senza chiedere
  breaks('del latte su uno scaffale normale', ['ME-16'], ({ state, shelf }) => {
    const wall = addFurniture(state, { model: 'wall-shelf-large', place: { ...at(9, 2), facing: 2 }, paid: 0, state: 'ready' })
    Object.assign(wall.shelves[0], { product: 'fresh-milk', units: 6 })
    Object.assign(shelf.shelves[0], { product: null, units: 0 })
  })
  breaks('un cartellino della pasta in un frigo', ['ME-16'], ({ shelf }) => { shelf.shelves[1].label = 'penne' })
  breaks('le buste di una cassa su uno scaffale', ['ME-16'], ({ state }) => {
    addFurniture(state, { model: 'wall-shelf-small', place: { ...at(9, 2), facing: 2 }, paid: 0, state: 'ready' }).shelves[0].label = 'paper-bags'
  })
  breaks('zero pezzi in mano: da un ingresso non passerebbe più', ['ME-01'], ({ owner }) => { owner.goods.push({ product: 'fresh-milk', units: 0, home: { at: 'atDock', crate: 0 } }) })
  breaks('un ordine con zero pezzi', ['ME-01'], ({ line }) => { line.push({ product: 'fresh-milk', units: 0 }) })
})

test('un controllo sulle consegne si accorge di una fuori orario, di una dimenticata a bordo e di un camion dove non deve essere', () => {
  breaks('una consegna con due ore di arrivo diverse', ['ME-34'], ({ state: { deliveries: [delivery] } }) => { Object.assign(delivery, { arrives: delivery.arrives + 1_000 }) })
  /** Una consegna arrivata: ciò che non ci sta è ancora sul camion. */
  const waiting = (spoil: (state: State) => void): string[] => {
    const state = newShop()
    advance(state, onTheWay(state, 30, [['rice', 70]]).arrives)
    sound(state)
    assert.equal(state.deliveries[0].goods[0].units, 10)
    spoil(state)
    return found(state)
  }
  assert.deepEqual(waiting(({ now, deliveries: [held] }) => { Object.assign(held, { arrives: now + 5_000 }) }), ['ME-34'], 'è già qui, e dovrebbe ancora arrivare')
  assert.deepEqual(waiting(({ dock, history }) => { dock[2] = null; history.goods[0].bought -= 10 }), ['ME-35'], 'un posto si è liberato e nessuno l’ha detto')
  assert.deepEqual(waiting((state) => { setWake(state, 'truck', state.truck, state.now + 10_000) }), ['ME-35'], 'il camion se ne andrebbe con la merce a bordo')
  const leave = (state: State, minutes: number): void => {
    Object.assign(state.truck, { doing: 'leaving', since: state.now })
    setWake(state, 'truck', state.truck, state.now + minutes * 1_000)
  }
  assert.deepEqual(waiting((state) => { leave(state, 19) }), ['ME-35'], 'se ne sta già andando')
  const empty = newShop()
  leave(empty, 19)
  sound(empty)
  leave(empty, 20)
  assert.deepEqual(found(empty), ['ME-35'], 'per uscire dalla strada ci mette diciannove minuti')
  assert.deepEqual(waiting(({ deliveries, history }) => { deliveries[0].goods.pop(); history.goods[0].bought -= 10 }), ['ME-01'], 'una consegna scesa tutta, ancora in elenco')
  breaks('un camion che partirebbe tardi', ['ME-35'], ({ state }) => { setWake(state, 'truck', state.truck, state.truck.wake! + 1_000) })
  breaks('un camion che non parte', ['ME-35'], ({ state }) => { state.truck.wake = null })
  breaks('un camion via, con della merce portata chissà dove', ['ME-35'], ({ state }) => { state.truck.brought.push({ product: 'rice', units: 10 }) })
  breaks('un camion che arriva senza una consegna', ['ME-35'], ({ state }) => { Object.assign(state.truck, { doing: 'coming', since: state.now, wake: null }) })
})

test('un controllo sullo sviluppo si accorge di XP e livelli che non esistono, di chi non è salito, e di un punto che non torna', () => {
  breaks('gli XP', ['SV-01'], ({ state }) => { state.growth.xp = -1 })
  breaks('il livello', ['SV-01'], ({ state }) => { state.growth.level = 0 })
  breaks('un livello dopo l’ultimo', ['SV-01'], ({ state }) => { Object.assign(state.growth, { level: 301, points: 420 }) })
  breaks('XP che bastano per salire: al livello 1 ne servono 130', ['SV-08'], ({ state }) => { state.growth.xp = 130 })
  breaks('i punti sotto zero', ['SV-06'], ({ state }) => { state.growth.points = -1 })
  breaks('un punto che nessuno ha dato: fino al livello 5 sono cinque', ['SV-06'], ({ state }) => { Object.assign(state.growth, { level: 5, points: 6 }) })
})

test('un controllo sui soldi si accorge di un centesimo che non torna', () => {
  breaks('il saldo', ['SO-29'], ({ state }) => { state.money.balance++ })
  breaks('una riga che non porta al saldo dopo', ['SO-29'], ({ state }) => {
    pay(state, { kind: 'resale', amount: 100, about: null })
    state.money.rows.splice(0, 1, { ...state.money.rows[0], after: 1 })
  })
  breaks('il conto del giorno: spostando dei soldi da una voce a un’altra il saldo torna, le righe no', ['SO-34'], ({ state }) => {
    pay(state, { kind: 'resale', amount: 100, about: null })
    const [goods, resale] = state.money.days[0].kinds
    goods.amount += 100
    resale.amount -= 100
  })
  for (const row of ['income', 'goods', 'bags', 'transport'] as const) breaks(`il conto del giorno: ${row}`, ['SO-34'], ({ state }) => { state.money.days[0].profit[row]++ })
  breaks('gli scontrini', ['SO-34'], ({ state }) => { state.money.days[0].receipts++ })
  // una riga sbagliata si vede anche quando il conto del giorno è sbagliato come lei
  const spoil = (state: State, change: Partial<LedgerRow>): void => { state.money.rows.splice(0, 1, { ...state.money.rows[0], ...change }) }
  breaks('un ordine che pesa sull’utile più del suo trasporto', ['SO-17'], ({ state }) => { spoil(state, { profit: -600 }); state.money.days[0].profit.transport = -600 })
  breaks('un ordine senza i suoi pezzi', ['SO-17'], ({ state }) => { spoil(state, { lines: [] }) })
  breaks('uno scontrino che non vale i suoi pezzi', ['SO-17'], ({ state }) => { receipt(state, [line('rice', 2)]); state.money.rows.splice(1, 1, { ...state.money.rows[1], lines: [line('rice', 1)] }) })
  breaks('un arredo che pesa sull’utile', ['SO-17'], ({ state }) => { pay(state, { kind: 'furniture', amount: -100, about: null }); state.money.rows.splice(1, 1, { ...state.money.rows[1], profit: -100 }) })
})

test('il conto del giorno si controlla anche per i sette giorni passati, che hanno ancora le righe; prima no', () => {
  const { state } = smallShop()
  for (let day = 2; day <= 12; day++) {
    advance(state, state.now + 1_440_000)
    pay(state, { kind: 'resale', amount: day, about: null })
  }
  sound(state)
  assert.equal(state.money.rows[0].day, 5)
  // il saldo torna lo stesso: del giorno 4 non restano righe con cui confrontarlo
  state.money.days[3].kinds[0].amount--
  state.money.days[4].kinds[0].amount++
  assert.deepEqual(check(state).map(({ rule, says }) => [rule, says.slice(0, 8)]), [['SO-34', 'giorno 5']])
})

test('un controllo sulle persone si accorge di chi è dove non può stare', () => {
  breaks('dentro il frigo', ['CL-78'], ({ shelf, owner }) => { owner.cell = cellNumber(shelf.place) })
  breaks('un cliente nel retro', ['CL-78'], ({ state }) => {
    const customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(15, 3)), facing: 0 })
    setWake(state, 'person', customer, state.now + 5_000)
  })
})

test('un controllo sulle vie si accorge di ciò che la posa non avrebbe permesso (CO-47, CO-51)', () => {
  const put = (state: State, model: string, col: number, row: number, facing: Facing = 2): void => { addFurniture(state, { model, place: { ...at(col, row), facing }, paid: 0, state: 'ready' }) }
  breaks('una fioriera davanti al frigo', ['CO-47'], ({ state }) => { put(state, 'decorative-herb-pot', 5, 3) })
  breaks('la sala tagliata in due', ['CO-51'], ({ state }) => { for (let col = 2; col <= 13; col++) put(state, 'wall-shelf-small', col, 6) })
  breaks('l’ingresso chiuso da fuori', ['CO-51'], ({ state }) => { for (const [col, row] of [[10, 12], [13, 12], [11, 13], [12, 13]]) put(state, 'bollard', col, row) })
  breaks('il portone chiuso', ['CO-51'], ({ state }) => { for (const col of [16, 17]) put(state, 'bollard', col, 7) })
})

test('un controllo sulle sveglie si accorge di chi resterebbe fermo per sempre', () => {
  breaks('chi cammina senza una sveglia', ['sveglie'], ({ owner }) => { owner.wake = null })
  breaks('un cliente che nessuno sveglierà', ['sveglie'], ({ state }) => { enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(5, 5)), facing: 0 }) })
  breaks('il proprietario fermo, con una sveglia', ['sveglie'], ({ owner }) => { owner.goal = null; owner.from = null })
  breaks('una sagoma che non arriverà mai', ['sveglie'], ({ state }) => { addFurniture(state, { model: 'wall-shelf-small', place: { ...at(2, 2), facing: 2 }, paid: 0, state: 'ghost' }).wake = null })
  breaks('un frigo montato che aspetta ancora il pacco', ['sveglie'], ({ state, shelf }) => { setWake(state, 'furniture', shelf, state.now + 5_000) })
  breaks('una sveglia già passata', ['sveglie', 'ricavato'], ({ state, owner }) => { owner.wake = state.now - 1 })
  breaks('un numero d’ordine che il contatore deve ancora dare', ['sveglie'], ({ state }) => { state.nextOrder-- })
})

/** Lo stesso negozio, con il proprietario a metà di un montaggio. */
function buildingShop() {
  const shop = smallShop(), { state, owner } = shop, parcel = addFurniture(state, { model: 'wall-shelf-small', place: { ...at(9, 9), facing: 2 }, paid: 0, state: 'parcel' })
  order(state, { do: 'owner.work', work: { kind: 'build', furniture: parcel.id } })
  while (!owner.gesture) advance(state, state.now + 100)
  advance(state, state.now + 5_000)
  sound(state)
  return { ...shop, parcel, task: state.tasks[0] }
}
test('un controllo sugli incarichi si accorge di chi lavora a vuoto, e di un montaggio che non torna', () => {
  const breaks = (what: string, rules: readonly string[], spoil: (shop: ReturnType<typeof buildingShop>) => void): void => {
    const shop = buildingShop()
    spoil(shop)
    assert.deepEqual(found(shop.state), rules, what)
  }
  breaks('un incarico di chi non c’è', ['PA-32', 'CO-64'], ({ task }) => { Object.assign(task, { who: 999 }) })
  breaks('due incarichi per uno solo', ['PA-32'], ({ state, task }) => { state.tasks.push({ ...task, id: newId(state) }) })
  breaks('un incarico che non si può più fare: il pacco è già montato', ['PA-38', 'CO-64'], ({ parcel }) => { parcel.state = 'ready' })
  breaks('un gesto senza un incarico', ['CO-64'], ({ state }) => { state.tasks.pop() })
  breaks('un pacco girato e spostato di nascosto: lui lavora ancora dov’era', ['CO-64', 'ricavato'], ({ parcel }) => { parcel.place = { ...at(5, 9), facing: 2 } })
  breaks('lavora a un altro arredo', ['CO-64'], ({ owner, shelf }) => { owner.gesture = { kind: 'build', furniture: shelf.id } })
  breaks('lavora girato dall’altra parte', ['CO-64'], ({ owner }) => { owner.facing = ((owner.facing + 2) % 4) as Facing })
  breaks('lavora senza una sveglia: non finirebbe mai', ['sveglie'], ({ owner }) => { owner.wake = null })
  breaks('due incarichi con lo stesso id', ['PA-32', 'id'], ({ state, task }) => { state.tasks.push({ ...task }) })
  // il lavoro già fatto: su un pacco, e meno di quanto ce ne vuole in tutto (15 minuti)
  breaks('un montaggio già finito, su un pacco', ['CO-62'], ({ parcel }) => { parcel.built = 15_000 })
  breaks('meno di niente', ['CO-62'], ({ parcel }) => { parcel.built = -1 })
  breaks('del lavoro già fatto su un arredo pronto', ['CO-62'], ({ shelf }) => { shelf.built = 1_000 })
  const { state, parcel } = buildingShop()
  parcel.built = 14_999
  sound(state)
})

test('un controllo sugli avvisi si accorge di due aperti per lo stesso problema, e di uno che finisce prima di cominciare', () => {
  /** Un avviso scritto a mano: manca la pasta, da cinque minuti. */
  const add = (state: State, more: Partial<NoticeState> = {}): void => {
    state.notices.push({ id: newId(state), code: 'product.missing', about: 'penne', data: { then: 'order' }, since: state.now - 5_000, until: null, read: false, ...more } as NoticeState)
  }
  breaks('due aperti per la pasta', ['SC-125'], ({ state }) => { add(state); add(state) })
  breaks('uno aperto e uno finito', [], ({ state }) => { add(state, { until: state.now }); add(state) })
  breaks('due prodotti', [], ({ state }) => { add(state); add(state, { about: 'rice' } as Partial<NoticeState>) })
  breaks('due giorni chiusi sono due notizie', [], ({ state }) => { for (const day of [1, 2]) add(state, { code: 'day.closed', about: null, data: { day, profit: 0 } } as Partial<NoticeState>) })
  breaks('uno che nascerà fra un attimo', ['SC-125'], ({ state }) => { add(state, { since: state.now + 1 }) })
  breaks('uno che finirà fra un attimo', ['SC-125'], ({ state }) => { add(state, { until: state.now + 1 }) })
  breaks('uno finito prima di cominciare', ['SC-125'], ({ state }) => { add(state, { until: state.now - 5_001 }) })
})

/** Un collo di penne allo scarico, uno scaffale vuoto e uno di riso, e il proprietario che porta le penne: `minutes` dopo il clic. */
function stockingShop(minutes: number) {
  const state = newShop(), [penne, rice] = [2, 5].map((col) => addFurniture(state, { model: 'wall-shelf-small', place: { ...at(col, 2), facing: 2 }, paid: 0, state: 'ready' }))
  penne.shelves[0].label = 'penne'
  toDock(state, 0, 'penne', 24)
  toDock(state, 1, 'rice', 10)
  toShelf(state, rice.id, 1, 'rice', 5)
  order(state, { do: 'owner.work', work: { kind: 'restock', furniture: penne.id, shelves: [1] } })
  pass(state, minutes)
  return { state, penne: penne.shelves[0], rice: rice.shelves[0], owner: state.people[0], task: state.tasks[0] }
}
test('un controllo su ciò che è riservato si accorge di chi usa i pezzi o il posto di un altro', () => {
  const breaks = (what: string, minutes: number, rules: readonly string[], spoil: (shop: ReturnType<typeof stockingShop>) => void): void => {
    const shop = stockingShop(minutes)
    spoil(shop)
    assert.deepEqual(found(shop.state), rules, what)
  }
  const GOING = 1, CARRYING = 8
  const count = (state: State, product: string, more: number): void => { state.history.goods.find((one) => one.product === product)!.bought += more }
  breaks('dei pezzi che doveva prendere non ci sono più', GOING, ['ME-06', 'ME-66'], ({ state }) => { state.dock[0]!.units -= 5; count(state, 'penne', -5) })
  breaks('in quel posto c’è un altro prodotto', GOING, ['ME-06', 'ME-66'], ({ state }) => { state.dock[0] = { product: 'rice', units: 1 }; count(state, 'penne', -24); count(state, 'rice', 1) })
  breaks('il posto sul ripiano se l’è preso qualcun altro', CARRYING, ['ME-07', 'ME-66'], ({ state, penne }) => { Object.assign(penne, { product: 'penne', units: 10 }); count(state, 'penne', 10) })
  breaks('dove deve tornare la merce ce n’è già dell’altra', CARRYING, ['ME-07'], ({ state }) => { state.dock[0] = { product: 'penne', units: 1 }; count(state, 'penne', 1) })
  breaks('dove deve tornare la merce ce n’è di un altro prodotto', CARRYING, ['ME-06'], ({ state }) => { state.dock[0] = { product: 'rice', units: 1 }; count(state, 'rice', 1) })
  breaks('chi lavora non sa da dove viene ciò che ha in mano', CARRYING, ['ME-07'], ({ owner }) => { owner.goods.push({ ...owner.goods.pop()!, home: null }) })
  breaks('un cliente che saprebbe dove rimettere la sua spesa', GOING, ['ME-07'], ({ state }) => {
    const customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(5, 5)), facing: 0 })
    setWake(state, 'person', customer, state.now + 5_000)
    customer.goods.push({ product: 'rice', units: 1, home: { at: 'atDock', crate: 2 } })
    count(state, 'rice', 1)
  })
  breaks('lo stesso posto promesso a due prodotti, un pezzo di troppo', CARRYING, ['ME-07', 'ME-13'], ({ state, owner }) => { owner.goods.push({ product: 'rice', units: 1, home: { at: 'atDock', crate: 0 } }); count(state, 'rice', 1) })
  breaks('lo porta in un arredo che non è pronto', CARRYING, ['ME-06', 'ME-66'], ({ state }) => { state.furniture.at(-2)!.state = 'parcel' })
  breaks('del latte in un ripiano normale: di posto per lui non ce n’è', CARRYING, ['ME-07', 'ME-66'], ({ state, owner, task }) => {
    owner.goods.splice(0, 1, { ...owner.goods[0], product: 'fresh-milk' })
    task.trip = { ...task.trip!, product: 'fresh-milk' }
    count(state, 'penne', -24)
    toDock(state, 3, 'fresh-milk', 24)
    state.dock[3] = null
  })
  breaks('il cartellino è cambiato, e nessuno gliel’ha detto', CARRYING, ['ME-66'], ({ penne }) => { penne.label = 'rice' })
  breaks('ne ha in mano meno di quanti ne deve posare', CARRYING, ['ME-66'], ({ state, owner }) => { owner.goods[0].units--; count(state, 'penne', -1) })
  breaks('un viaggio che non porta niente da nessuna parte', GOING, ['ME-66'], ({ task }) => { task.trip = null })
})

test('un controllo su ciò che si ricava si accorge di chi cambia lo stato senza dirlo', () => {
  breaks('un arredo spostato di nascosto', ['ricavato'], ({ shelf }) => { shelf.place = { ...at(7, 2), facing: 2 } })
  for (const who of ['customers', 'squad', 'carriers'] as const) {
    breaks(`una via chiusa di nascosto a ${who}`, ['ricavato'], ({ state }) => { planOf(state).exits[who][cellNumber(at(11, 10))] = 0 })
  }
  breaks('un arredo messo in elenco senza un posto', ['ricavato'], ({ state, shelf }) => { state.furniture.push({ ...structuredClone(shelf), id: newId(state), state: 'ghost', wake: state.now + 5_000, place: { ...at(9, 9), facing: 0 }, shelves: shelf.shelves.map(() => ({ label: null, product: null, units: 0 })) }) })
  breaks('una persona tolta dall’elenco senza farla uscire', ['ricavato'], ({ state }) => {
    enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(5, 5)), facing: 0 })
    state.people.pop()
  })
})

test('un controllo sugli id si accorge dei doppioni e del disordine', () => {
  breaks('due con lo stesso id', ['id'], ({ state }) => { Object.assign(state.deliveries[0], { id: state.people[0].id }) })
  breaks('un avviso con l’id di una persona', ['id'], ({ state }) => {
    state.notices.push({ id: state.people[0].id, code: 'day.closed', about: null, data: { day: 1, profit: 0 }, since: state.now, until: null, read: false })
  })
  breaks('un elenco in disordine', ['id'], ({ state }) => { state.furniture.reverse() })
  breaks('un id che il contatore deve ancora dare', ['id'], ({ state }) => { Object.assign(state.deliveries[0], { id: state.nextId }) })
})

test('i controlli si accorgono di ciò che un salvataggio perderebbe', () => {
  const { state } = smallShop()
  Object.assign(state.shop, { note: undefined })
  assert.throws(() => check(state), /stato\.shop\.note: undefined non si può salvare/)
})

test('un controllo sul salvataggio si accorge di una partita che poi non si riaprirebbe', () => {
  breaks('un ripiano in meno di quanti ne ha il suo modello', ['PA-94'], ({ shelf }) => { shelf.shelves.pop() })
  breaks('un arredo a cui manca una voce', ['PA-94'], ({ shelf }) => { delete (shelf as { paid?: number }).paid })
})
