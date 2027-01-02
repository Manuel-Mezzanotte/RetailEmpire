// I controlli sempre accesi (docs/tecnica/regole.md, 12): ognuno deve accorgersi del suo guasto. Qui i guasti si fanno apposta, a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, check, type State } from '../../src/rules'
import { goToCheckout } from '../../src/rules/checkout/line'
import { moveUnits } from '../../src/rules/goods/move'
import { openNow } from '../../src/rules/hours/opening'
import { pay } from '../../src/rules/money/pay'
import { enter } from '../../src/rules/people/people'
import { addFurniture } from '../../src/rules/plan/furniture'
import { planOf } from '../../src/rules/plan/plan'
import { whyNotPlay } from '../../src/rules/possible'
import { newId, type ArticleState, type CauseTotal, type LedgerRow, type NoticeState, type TaskState, type VisitState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { edgeNumber } from '../../src/rules/plan/cells'
import { planChanged } from '../../src/rules/walk/plan-changed'
import { COLUMNS, ROWS, cellNumber, type Facing, type Place } from '../../src/shared/basics'
import { customerAt } from './errands'
import { E, put } from './placing'
import { line, receipt } from './sales'
import { at, go, newShop, order, pass, sound } from './shop'
import { onTheWay, toDock, toShelf } from './stock'
import { come } from './visits'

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
/** Quante caselle ha un piano. */
const FLOOR = COLUMNS * ROWS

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
  breaks('uno scontrino con dei pezzi che sono ancora qui', ['SO-34', 'SO-77'], ({ state }) => { pay(state, { kind: 'sale', lines: [line('fresh-milk', 1)], bags: 0 }) })
  breaks('una busta uscita con nessuno', ['SO-34'], ({ state }) => {
    receipt(state, [line('rice', 1)], 1)
    const bags = state.history.goods.find(({ product }) => product === 'paper-bags')!
    bags.bought++
    bags.sold++
  })
  breaks('venduti oggi più di quanti ne sono mai usciti', ['ME-09', 'SO-77'], ({ state }) => { state.history.goods[0].today++ })
  breaks('venduti oggi sotto zero', ['ME-09', 'SO-77'], ({ state }) => { state.history.goods[0].today-- })
  breaks('pezzi che nessuno ha comprato', ['ME-02'], ({ line }) => { line.push({ product: 'butter', units: 1 }) })
  breaks('un ripiano troppo pieno: ci stanno 8 bottiglie', ['ME-15'], ({ state, shelf }) => { shelf.shelves[0].units = 9; state.dock[1]!.units -= 3 })
  breaks('un ripiano senza prodotto, con dei pezzi', ['ME-15', 'ME-02'], ({ shelf }) => { shelf.shelves[0].product = null })
  breaks('un ripiano con un prodotto e nessun pezzo', ['ME-15'], ({ shelf }) => { shelf.shelves[1].product = 'fresh-milk' })
  breaks('un collo con più di 24 bottiglie', ['ME-43'], ({ state, shelf }) => { state.dock[0]!.units = 25; shelf.shelves[0].units-- })
  breaks('un collo con zero pezzi', ['ME-43'], ({ state }) => { state.dock[4] = { product: 'fresh-milk', units: 0 } })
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
  breaks('un prezzo sotto un centesimo', ['SO-04'], ({ state }) => { state.money.prices.push({ product: 'rice', price: 0 }) })
  breaks('un prezzo più di dieci volte il consigliato', ['SO-04'], ({ state }) => { state.money.prices.push({ product: 'rice', price: 3_001 }) })
  breaks('il consigliato, scritto come se fosse una scelta', ['SO-03'], ({ state }) => { state.money.prices.push({ product: 'rice', price: 300 }) })
  breaks('due prezzi per un prodotto', ['SO-05'], ({ state }) => { state.money.prices.push({ product: 'rice', price: 290 }, { product: 'rice', price: 280 }) })
  breaks('due minimi e massimi per un prodotto', ['ME-68'], ({ state }) => { state.limits.push({ product: 'rice', min: 0, max: 20 }, { product: 'rice', min: 5, max: 30 }) })
  breaks('fra il minimo e il massimo non ci sta un collo', ['ME-69'], ({ state }) => { state.limits.push({ product: 'rice', min: 15, max: 20 }) })
  breaks('le buste con un prezzo', ['SO-05'], ({ state }) => { state.money.prices.push({ product: 'paper-bags', price: 5 }) })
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
  for (const row of ['income', 'goods', 'bags', 'transport'] as const) breaks(`il conto del giorno: ${row}`, row === 'income' ? ['SO-34', 'SO-77'] : ['SO-34'], ({ state }) => { state.money.days[0].profit[row]++ })
  // una voce nuova senza la sua casella; e riaprendo la partita non la si riconosce
  breaks('soldi che non stanno in nessuna casella del Conto', ['SO-34', 'PA-94'], ({ state }) => { pay(state, { kind: 'fine' as 'works', amount: -100, about: null }) })
  // le vendite di ogni prodotto devono fare gli stessi soldi, e i loro giorni arrivare a oggi
  breaks('un pezzo venduto a un altro prezzo', ['SO-77'], ({ state }) => { receipt(state, [line('rice', 1)]); state.history.sales.days[0].goods[0].income++ })
  breaks('un giorno di vendite che non c’è', ['SO-77'], ({ state }) => { state.history.sales.days.splice(0, 1, { day: 2, goods: [] }) })
  // le ore di ieri devono fare il conto di ieri, in ordine, e arrivare fino a ieri
  const yesterday = (what: string, rules: readonly string[], spoil: (hours: State['history']['hours']) => void): void => breaks(what, rules, ({ state }) => {
    pay(state, { kind: 'resale', amount: 100, about: null })
    advance(state, state.now + 1_440_000)
    assert.deepEqual(state.history.hours.map(({ day, hours }) => [day, hours.length]), [[1, 1]])
    spoil(state.history.hours)
  })
  yesterday('le ore di ieri', [], () => {})
  yesterday('un’ora che ha incassato di più', ['SO-77'], ([{ hours }]) => { hours[0].kinds[0].amount++ })
  yesterday('un’ora che si ripete', ['SO-77'], ([{ hours }]) => { hours.push({ ...hours[0], kinds: [] }) })
  yesterday('un’ora dopo mezzanotte', ['SO-77'], ([{ hours }]) => { hours[0] = { ...hours[0], hour: 24 } })
  yesterday('le ore di un giorno che non è finito', ['SO-77'], (days) => { days.push({ day: 2, hours: [] }) })
  breaks('gli scontrini', ['SO-34'], ({ state }) => { state.money.days[0].receipts++ })
  // una riga sbagliata si vede anche quando il conto del giorno è sbagliato come lei
  const spoil = (state: State, change: Partial<LedgerRow>): void => { state.money.rows.splice(0, 1, { ...state.money.rows[0], ...change }) }
  breaks('un ordine che pesa sull’utile più del suo trasporto', ['SO-17'], ({ state }) => { spoil(state, { profit: -600 }); state.money.days[0].profit.transport = -600 })
  breaks('un ordine senza i suoi pezzi', ['SO-17'], ({ state }) => { spoil(state, { lines: [] }) })
  breaks('uno scontrino che non vale i suoi pezzi', ['SO-17'], ({ state }) => { receipt(state, [line('rice', 2)]); state.money.rows.splice(1, 1, { ...state.money.rows[1], lines: [line('rice', 1)] }) })
  breaks('un arredo che pesa sull’utile', ['SO-17'], ({ state }) => { pay(state, { kind: 'furniture', amount: -100, about: null }); state.money.rows.splice(1, 1, { ...state.money.rows[1], profit: -100 }) })
})

test('un controllo sulle cause si accorge di una contata due volte, di una lista che non valeva niente e di una fotografia che non può essere (CL-55, CL-97, CL-99)', () => {
  const dear = { at: 1_000, price: 300, most: 299 }, photo = { at: 1_000, shelf: null, inStockroom: 0, atDock: 0, owner: { code: 'owner.idle' } } as const
  const rice = { cause: 'price', product: 'rice', customers: 2, lost: 600, moment: dear } as const
  const causes = (what: string, rules: readonly string[], ...rows: readonly CauseTotal[]): void => breaks(what, rules, ({ state }) => { state.money.days[0].causes.push(...rows) })
  causes('niente: vanno bene', [], rice, { ...rice, product: 'salt', lost: null, moment: null }, { ...rice, cause: 'missing', moment: photo })
  causes('la stessa due volte', ['CL-97'], rice, rice)
  causes('nessun cliente', ['CL-97'], { ...rice, customers: 0 })
  causes('due liste che valevano un centesimo', ['CL-55'], { ...rice, lost: 1 })
  causes('un prezzo che avrebbe pagato', ['CL-99'], { ...rice, moment: { ...dear, most: 300 } })
  causes('una fotografia di domani', ['CL-99'], { ...rice, cause: 'missing', moment: { ...photo, at: 430_000 } })
  breaks('una fotografia di nove giorni fa', ['CL-99'], ({ state }) => {
    advance(state, state.now + 8 * 1_440_000)
    assert.deepEqual(found(state), [])
    state.money.days[0].causes.push(rice)
  })
  const visiting = (what: string, rules: readonly string[], visit: Partial<VisitState>): void => breaks(what, rules, ({ state }) => { setWake(state, 'person', come(state, visit), state.now + 1_000) })
  const went = (how: 'missing' | 'price' | 'without' | 'taken' | null): VisitState['list'] => [{ product: 'rice', units: 1, matters: 'normal', went: how }]
  visiting('un prezzo troppo alto', [], { list: went('price'), moment: dear })
  visiting('uno di cui ha fatto a meno', [], { list: went('without'), moment: dear })
  visiting('un ripiano vuoto', [], { list: went('missing'), moment: photo })
  visiting('la fotografia di chi non ha ancora guardato niente', ['CL-99'], { list: went(null), moment: dear })
  visiting('quella di un prezzo, e gli mancava', ['CL-99'], { list: went('missing'), moment: dear })
  visiting('quella di un ripiano, ed era il prezzo', ['CL-99'], { list: went('price'), moment: photo })
})

test('un controllo sui gruppi si accorge di chi non abita nel quartiere, di uno che c’è due volte e di orari che non vengono uno dopo l’altro (CL-02, CL-14, CL-143)', () => {
  const party = { people: 1, travel: 'foot', budget: 3_000, carrier: 'hand', errand: null, came: 420_000, entered: null, paid: null, joined: null, out: null } as const
  const coming = (what: string, rules: readonly string[], ...visits: readonly Partial<VisitState>[]): void => breaks(what, rules, ({ state }) => {
    for (const visit of visits) {
      const person = come(state, { ...visit, group: 5 })
      Object.assign(person.visit!, { group: visit.group ?? 5 })
      if (visit.party?.entered === null) Object.assign(person, { cell: cellNumber(at(14, 16)) })
      setWake(state, 'person', person, state.now + 1_000)
    }
  })
  coming('uno che arriva, uno che è dentro e un passante della fase 1', [], { party }, { party: { ...party, entered: 420_050 }, group: 6 }, { group: 5, party: null })
  coming('un gruppo che non c’è', ['CL-02'], { party, group: 99_999 })
  coming('un gruppo di nessuno', ['CL-02'], { party: { ...party, people: 0 } })
  coming('lo stesso gruppo due volte, anche se di un altro giorno', ['CL-14'], { party }, { party, day: 0 })
  coming('un gruppo di domani', ['CL-14'], { party, day: 2 })
  coming('arrivato da un’ora che deve ancora venire', ['CL-143'], { party: { ...party, came: 430_000 } })
  coming('entrato prima di arrivare', ['CL-143'], { party: { ...party, entered: 419_999 } })
  coming('ha pagato, e non ha preso niente', ['CL-143'], { leaving: true, party: { ...party, entered: 420_050, paid: 420_060 } })
  // cestini e carrelli: quanto si porta, e che cosa resta da fare
  const inside = { ...party, entered: 420_050 }
  coming('va a prendere un cestino', [], { party: { ...inside, errand: 'basket' } })
  coming('esce, e ha ancora il carrello da riportare', [], { leaving: true, party: { ...inside, carrier: 'cart', errand: 'return' } })
  coming('va a prendere un cestino, e ne ha già uno', ['CL-70'], { party: { ...inside, carrier: 'basket', errand: 'basket' } })
  coming('riporta un carrello, e sta ancora facendo la spesa', ['CL-70'], { party: { ...inside, carrier: 'cart', errand: 'return' } })
  coming('riporta un carrello che non ha', ['CL-70'], { leaving: true, party: { ...inside, errand: 'return' } })
  coming('esce, e va a prendere un cestino', ['CL-70'], { leaving: true, party: { ...inside, errand: 'basket' } })
  coming('cerca ancora ciò che non gli sta in mano', ['CL-65'], { party: inside, list: [{ product: 'rice', units: 4, matters: 'normal', went: null }, { product: 'salt', units: 1, matters: 'normal', went: 'noRoom' }, { product: 'flour', units: 1, matters: 'normal', went: null }] })
  const rice: ArticleState = { product: 'rice', units: 1, matters: 'normal', went: 'missing' }
  coming('non trova il riso, che mancava', [], { party: inside, list: [rice], thoughts: [{ at: 420_000, thought: { is: 'notFound', product: 'rice' } }] })
  coming('non trova il riso, che costava troppo', ['CL-130'], { party: inside, list: [{ ...rice, went: 'price' }], thoughts: [{ at: 420_000, thought: { is: 'notFound', product: 'rice' } }] })
  coming('ha trovato tutto, e gli manca il riso', ['CL-130'], { party: inside, list: [rice], thoughts: [{ at: 420_000, thought: { is: 'foundAll' } }] })
  coming('pensa due volte la stessa cosa', ['CL-130'], { party: inside, list: [rice], thoughts: [{ at: 420_000, thought: { is: 'wantsCart' } }, { at: 420_000, thought: { is: 'wantsCart' } }] })
  breaks('in mezzo alla sala, e non è mai entrato', ['CL-143'], ({ state }) => { setWake(state, 'person', come(state, { group: 5, party }), state.now + 1_000) })
  breaks('deve arrivare un gruppo che non c’è', ['CL-02'], ({ state }) => {
    toShelf(state, put(state, ['checkout-compact', 9, 9, E]), 1, 'paper-bags', 5)
    openNow(state)
    state.visits.late.push({ group: 99_999, day: 1, at: state.now + 900_000 })
  })
})

test('un controllo sui ricordi si accorge di una visita senza il suo gruppo, di un gruppo senza visite e di una storia che non può essere (CL-132)', () => {
  const visit = { id: 1, look: 0, wardrobe: 1, group: 5, day: 1, people: 1, travel: 'foot', budget: 3_000, carrier: 'hand', came: 420_000, entered: 420_010, paid: 420_060, joined: 420_040, out: 420_080, left: 420_090, impulse: null, moment: null } as const
  const group = { id: 5, wardrobe: 1, visits: 1, first: 1, last: 1, days: 1, spent: 300, departments: [{ department: 'dept-pantry', units: 1 }], recent: ['rice'] }
  const past = (what: string, rules: readonly string[], visitChange: object | null = {}, groupChange: object | null = {}): void => breaks(what, rules, ({ state }) => {
    const id = newId(state)
    if (visitChange) state.history.visits.push({ ...visit, list: [], swaps: [], lacked: [], browse: null, thoughts: [], taken: [{ product: 'rice', units: 1, price: 300 }], id, ...visitChange })
    if (groupChange) state.groups.push({ ...structuredClone(group), ...groupChange })
  })
  past('una visita, e il suo gruppo', [])
  past('un gruppo di cui non si conserva più la visita', [], null)
  past('una visita di nessuno', ['CL-132'], {}, null)
  past('di un gruppo che non c’è', ['CL-132'], { group: 99_999 }, { id: 99_999 })
  breaks('di chi è ancora nel lotto', ['CL-132'], ({ state, owner }) => {
    state.history.visits.push({ ...visit, list: [], swaps: [], lacked: [], browse: null, thoughts: [], taken: [{ product: 'rice', units: 1, price: 300 }], id: owner.id })
    state.groups.push(structuredClone(group))
  })
  past('di chi deve ancora nascere', ['CL-132'], { id: 99_999 })
  past('di nessuna persona', ['CL-132'], { people: 0 })
  past('uscito prima di entrare', ['CL-132'], { left: 420_005 })
  past('uscito da un’ora che deve ancora venire', ['CL-132'], { left: 430_000 })
  past('ha pagato, e non ha preso niente', ['CL-132'], { taken: [] })
  past('un gruppo che non è mai venuto', ['CL-132'], null, { visits: 0 })
  past('venuto l’ultima volta prima della prima', ['CL-132'], null, { first: 2 })
  past('venuto domani', ['CL-132'], null, { last: 2 })
  past('l’ultimo giorno non è venuto', ['CL-132'], null, { days: 2 })
  past('si ricorda di ventinove giorni', ['CL-132'], null, { days: 2 ** 28 + 1 })
  past('ha speso, e non si sa per che cosa', ['CL-132'], null, { recent: [] })
  past('ha comprato, e non ha speso', ['CL-132'], null, { spent: 0 })
  past('lo stesso prodotto due volte fra gli ultimi', ['CL-132'], null, { recent: ['rice', 'rice'] })
  past('sette prodotti', ['CL-132'], null, { recent: ['rice', 'penne', 'salt', 'sugar', 'flour', 'vinegar', 'polenta'] })
  breaks('due gruppi scambiati di posto', ['CL-132'], ({ state }) => { state.groups.push({ ...structuredClone(group), id: 6 }, structuredClone(group)) })
})

test('il conto del giorno si controlla anche per i sette giorni passati, che hanno ancora le righe; prima lo dicono le sue ore', () => {
  const { state } = smallShop()
  for (let day = 2; day <= 12; day++) {
    advance(state, state.now + 1_440_000)
    pay(state, { kind: 'resale', amount: day, about: null })
  }
  sound(state)
  assert.equal(state.money.rows[0].day, 5)
  // il saldo torna lo stesso: del giorno 4 non restano righe con cui confrontarlo, ma le ore sì (SO-77)
  state.money.days[3].kinds[0].amount--
  state.money.days[4].kinds[0].amount++
  assert.deepEqual(check(state).map(({ rule, says }) => [rule, /giorno \d+/.exec(says)![0]]), [['SO-34', 'giorno 5'], ['SO-77', 'giorno 4'], ['SO-77', 'giorno 5']])
})

test('un controllo sulle persone si accorge di chi è dove non può stare', () => {
  breaks('dentro il frigo', ['CL-78'], ({ shelf, owner }) => { owner.cell = cellNumber(shelf.place) })
  breaks('un cliente nel retro', ['CL-78'], ({ state }) => {
    const customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(15, 3)), facing: 0 })
    setWake(state, 'person', customer, state.now + 5_000)
  })
  breaks('viene da una casella che non c’è', ['CL-78'], ({ owner }) => { owner.from = -1 })
  breaks('va in una casella che non c’è', ['CL-78'], ({ owner }) => { owner.goal = FLOOR * 5 })
  breaks('nessun proprietario', ['PA-31'], ({ state }) => { Object.assign(state.people[0], { kind: 'employee' }) })
  breaks('due proprietari', ['PA-31'], ({ state }) => {
    const other = enter(state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(at(5, 5)), facing: 0 })
    setWake(state, 'person', other, state.now + 5_000)
    Object.assign(other, { kind: 'owner', goal: cellNumber(at(6, 5)) })
  })
})

test('un controllo sull’ora si accorge di una che non può esistere, e di un conto che non è quello di oggi', () => {
  breaks('le 06:59 del giorno 1', ['PA-28'], ({ state }) => { state.now = 419_000 })
  breaks('una mezzanotte che non verrebbe mai', ['PA-50', 'PA-94'], ({ state }) => { state.midnight.wake = null })
  breaks('la mezzanotte di domani', ['PA-50', 'ricavato'], ({ state }) => { state.midnight.wake = 2_880_000 })
  breaks('nessun conto', ['PA-50', 'SO-29'], ({ state }) => { state.money.days.pop() })
  breaks('il conto di ieri', ['PA-50', 'SO-34'], ({ state }) => { Object.assign(state.money.days[0], { day: 0 }) })
})

test('un controllo sull’edificio si accorge di ciò che non sta nella griglia', () => {
  type Plan = State['plan']
  for (const [what, rule, spoil] of [
    ['un terreno che non c’è', 'CO-14', ({ lots }) => { lots.push(8) }],
    ['una stanza senza caselle', 'CO-07', ({ rooms }) => { rooms[2].cells = [] }],
    ['una stanza con un tratto senza lunghezza', 'CO-07', ({ rooms }) => { rooms[2].cells.push(9_000) }],
    ['una stanza con un tratto lungo zero', 'CO-07', ({ rooms }) => { rooms[2].cells.push(9_000, 0) }],
    ['una stanza che comincia prima della griglia', 'CO-07', ({ rooms }) => { rooms[2].cells[0] = -1 }],
    ['una stanza che finisce dopo il quinto piano', 'CO-07', ({ rooms }) => { rooms[2].cells.push(FLOOR * 5 - 2, 3) }],
    ['un muro oltre l’ultima colonna', 'CO-29', ({ pieces }) => { Object.assign(pieces[0].edge, { col: 122 }) }],
    ['una porta per metà fuori', 'CO-29', ({ pieces }) => { pieces.push({ edge: { col: 120, row: 5, floor: 0, side: 'north' }, piece: 'structure-door', paid: 0 }) }],
    ['un muro al sesto piano', 'CO-29', ({ pieces }) => { Object.assign(pieces[0].edge, { floor: 5 }) }],
    ['un posto dello scarico in meno', 'ME-43', ({ crates }) => { crates.pop() }],
    ['un posto dello scarico fuori', 'ME-43', ({ crates }) => { crates[5] = FLOOR * 5 }],
    ['la via del camion fuori', 'CO-87', ({ truckWay }) => { truckWay[0] = -1 }],
    ['una casella comprata fuori', 'CO-23', ({ bought }) => { bought.push({ paid: 2_500, cells: [FLOOR * 5, 1] }) }],
    ['una casella dipinta che non c’è', 'CO-113', ({ floorTints }) => { floorTints.push({ cell: -1, tint: 3 }) }],
    ['un bordo dipinto che non c’è', 'CO-113', ({ wallTints }) => { wallTints.push({ edge: { col: 5, row: 0, floor: 0, side: 'west' }, tints: [3, null] }) }],
  ] as const satisfies readonly (readonly [string, string, (plan: Plan) => void])[]) {
    const { state } = smallShop()
    spoil(state.plan)
    assert.equal(whyNotPlay(state)?.rule, rule, what)
  }
  // gli ultimi che ci stanno: due terreni, l'angolo della griglia al quinto piano, il lato est dell'ultima colonna
  const { state } = smallShop()
  state.plan.lots.push(7)
  state.plan.rooms.push({ use: 'back', cells: [FLOOR * 5 - 2, 2] })
  state.plan.pieces.push({ edge: { col: 121, row: 5, floor: 4, side: 'west' }, piece: 'structure-wall', paid: 0 })
  assert.equal(whyNotPlay(state), null)
})

test('un controllo sui muri si accorge di un buco, di due pezzi sullo stesso bordo, di stanze e caselle comprate che non tornano, e di tinte su ciò che non c’è, diverse su un pezzo solo o fuori ordine', () => {
  const wall = (col: number, row: number) => ({ ...at(col, row), side: 'north' as const }), floor = (col: number, row: number) => cellNumber(at(col, row))
  type Plan = State['plan']
  for (const [what, rule, spoil] of [
    ['un muro che manca', 'CO-26', ({ pieces }) => { pieces.splice(pieces.findIndex(({ piece }) => piece === 'structure-wall'), 1) }],
    // un divisorio manca a tutte e due le sue stanze, che senza sarebbero una
    ['un divisorio che manca', 'CO-26, CO-27', ({ pieces }) => { pieces.splice(pieces.findIndex(({ piece }) => piece === 'structure-partition'), 1) }],
    ['una stanza in due parti', 'CO-27', ({ rooms, pieces }) => {
      // (20, 2) è un angolo del retro: chiuso da due divisori, resta scritto nella stanza di prima
      const before = pieces.slice()
      pieces.splice(0, pieces.length, ...[...before, ...[{ ...at(20, 2), side: 'west' as const }, { ...at(20, 3), side: 'north' as const }].map((edge) => ({ edge, piece: 'structure-partition', paid: 6_000 }))].sort((a, b) => edgeNumber(a.edge) - edgeNumber(b.edge)))
      assert.equal(rooms.length, 3)
    }],
    ['una casella comprata sul piazzale', 'CO-35', ({ bought }) => { bought.push({ paid: 2_500, cells: [floor(5, 15), 1] }) }],
    ['una casella comprata due volte', 'CO-35', ({ bought }) => { bought.push({ paid: 2_500, cells: [floor(5, 5), 1] }, { paid: 3_000, cells: [floor(5, 5), 1] }) }],
    ['i prezzi delle caselle in disordine', 'CO-35', ({ bought }) => { bought.push({ paid: 2_500, cells: [floor(5, 5), 1] }, { paid: 2_000, cells: [floor(6, 5), 1] }) }],
    ['la porta sopra un muro', 'CO-128', ({ pieces }) => { pieces.find(({ piece, edge }) => piece === 'structure-wall' && edge.side === 'north' && edge.col === at(10, 12).col && edge.row === at(10, 12).row)!.piece = 'structure-wall-with-large-window' }],
    ['il piazzale dipinto', 'CO-113', ({ floorTints }) => { floorTints.push({ cell: floor(5, 15), tint: 3 }) }],
    ['lo scarico dipinto', 'CO-113', ({ floorTints }) => { floorTints.push({ cell: floor(16, 9), tint: 3 }) }],
    ['un bordo dipinto senza muro', 'CO-113', ({ wallTints }) => { wallTints.push({ edge: wall(5, 5), tints: [3, null] }) }],
    ['mezza porta dipinta', 'CO-115', ({ wallTints }) => { wallTints.push({ edge: wall(12, 12), tints: [3, null] }) }],
    ['un bordo senza nessuna tinta', 'ricavato', ({ wallTints }) => { wallTints.push({ edge: wall(5, 12), tints: [null, null] }) }],
    ['due caselle in disordine', 'ricavato', ({ floorTints }) => { floorTints.push({ cell: floor(6, 5), tint: 3 }, { cell: floor(5, 5), tint: 3 }) }],
    ['due bordi in disordine', 'ricavato', ({ wallTints }) => { wallTints.push({ edge: wall(6, 12), tints: [3, null] }, { edge: wall(5, 12), tints: [3, null] }) }],
    ['i muri in disordine', 'ricavato', ({ pieces }) => { pieces.reverse() }],
  ] as const satisfies readonly (readonly [string, string, (plan: Plan) => void])[]) {
    const { state } = smallShop()
    spoil(state.plan)
    planChanged(state)
    assert.deepEqual([...new Set(check(state).map((problem) => problem.rule))].join(', '), rule, what)
  }
})

test('un controllo sugli arredi si accorge di uno fuori dalla griglia o in un piano che non c’è, e di un negozio senza ingressi (CO-32)', () => {
  const placed = (place: Partial<Place>): string | undefined => {
    const { state } = smallShop()
    addFurniture(state, { model: 'wall-shelf-large', place: { ...at(9, 2), facing: 2, ...place }, paid: 0, state: 'ready' })
    return whyNotPlay(state)?.rule
  }
  // largo due caselle: nell'ultima colonna sporge, girato di un quarto no. Fuori dal negozio non ha spazio davanti, ma nella griglia ci sta
  assert.deepEqual([placed({}), placed({ col: 119 }), placed({ col: 120, facing: 1 })], [undefined, 'CO-47', 'CO-47'])
  assert.deepEqual([{ col: 120 }, { col: 0 }, { row: 0 }, { row: 87 }, { row: 86, facing: 1 as const }, { floor: 1 }, { floor: -1 }].map(placed), Array.from({ length: 7 }, () => 'CO-03'))
  const { state } = smallShop(), entrance = state.plan.pieces.findIndex(({ edge }) => edge.col === at(11, 12).col && edge.row === at(11, 12).row && edge.side === 'north')
  state.plan.pieces.splice(entrance, 1)
  // riaperta: la pianta si ricava di nuovo
  assert.deepEqual(whyNotPlay(structuredClone(state)), { rule: 'CO-32', says: 'non c’è nessun ingresso' })
})

test('un controllo su ciò che si disegna si accorge di un simbolo, di un colore e di un avatar che non ci sono', () => {
  breaks('un simbolo oltre il dodicesimo', ['PA-20'], ({ state }) => { Object.assign(state.shop, { symbol: 12 }) })
  breaks('un simbolo sotto zero', ['PA-20'], ({ state }) => { Object.assign(state.shop, { symbol: -1 }) })
  breaks('il primo colore', ['PA-21'], ({ state }) => { state.shop.main = 30 })
  breaks('il secondo colore', ['PA-21'], ({ state }) => { state.shop.second = -1 })
  breaks('la tinta di una casella', ['PA-21'], ({ state }) => { state.plan.floorTints.push({ cell: cellNumber(at(5, 5)), tint: 30 }) })
  breaks('la tinta di un muro', ['PA-21'], ({ state }) => { state.plan.wallTints.push({ edge: { ...at(3, 2), side: 'north' }, tints: [null, 30] }) })
  breaks('un terzo avatar', ['PA-23'], ({ owner }) => { Object.assign(owner, { look: 2 }) })
  breaks('un cliente con un vestito sotto zero', ['PA-23'], ({ state }) => {
    setWake(state, 'person', enter(state, { kind: 'customer', look: -1, wardrobe: 1, cell: cellNumber(at(5, 5)), facing: 0 }), state.now + 5_000)
  })
  breaks('gli ultimi di ogni elenco', [], ({ state, owner }) => {
    Object.assign(state.shop, { symbol: 11, main: 29, second: 0 })
    Object.assign(owner, { look: 1 })
    setWake(state, 'person', enter(state, { kind: 'customer', look: 99, wardrobe: 1, cell: cellNumber(at(5, 5)), facing: 0 }), state.now + 5_000)
  })
})

test('un controllo sul negozio si accorge di un orario che non può esistere, e di chi non aprirebbe o non chiuderebbe più', () => {
  /** Lo stesso negozio, aperto a mano alle 07:00 con una cassa pronta e delle buste. */
  const hours = (what: string, rules: readonly string[], spoil: (shop: State['shop'], state: State) => void): void => breaks(what, rules, ({ state }) => {
    const till = put(state, ['checkout-compact', 9, 9, E])
    toShelf(state, till, 1, 'paper-bags', 5)
    openNow(state)
    spoil(state.shop, state)
  })
  hours('aperto a mano, fuori dall’orario', [], () => {})
  hours('una fascia che finisce prima di cominciare', ['PA-58'], (shop) => { shop.week[0] = [{ from: 600, to: 480 }] })
  hours('una settimana di sei giorni', ['PA-58'], (shop) => { shop.week.pop() })
  hours('una sveglia che non c’è', ['PA-61'], (shop) => { shop.wake = null })
  hours('una sveglia un’ora dopo', ['PA-61', 'ricavato'], (shop) => { shop.wake! += 60_000 })
  hours('aperto da un’ora che deve ancora venire', ['PA-67'], (shop, state) => { shop.since = state.now + 1 })
  hours('aperto, ma nessuno lo ha mai aperto', ['PA-61', 'PA-60'], (shop) => { shop.started = false })
  hours('in chiusura, e dentro non c’è nessuno', ['PA-61', 'CL-13', 'PA-67'], (shop) => { shop.state = 'closing' })
  hours('il prossimo cliente un attimo più tardi', ['CL-13', 'ricavato'], (_, state) => { state.visits.wake! += 1 })
  hours('il prossimo cliente fra più di un giorno', ['CL-13', 'ricavato'], (_, state) => { state.visits.wake = state.now + 1_440_001 })
  hours('nessuno che deve ancora arrivare, alle sette di mattina', ['CL-13'], (_, state) => { state.visits.wake = null })
  hours('aspetta una cassa, ma è aperto', ['PA-64'], (shop) => { shop.waiting = true })
  hours('aperto fuori dall’orario, e non lo ha deciso nessuno', ['PA-66'], (shop) => { shop.byHand = false })
})

test('un controllo sulle file si accorge di una cassa o di un cliente che non ci sono, e di chi aspetta fuori posto', () => {
  const lines = (what: string, rules: readonly string[], spoil: (line: State['lines'][number], state: State) => void): void => breaks(what, rules, ({ state }) => {
    put(state, ['checkout-compact', 9, 9, E])
    for (const col of [10, 11, 3]) goToCheckout(state, customerAt(state, col, 9))
    pass(state, 1)
    spoil(state.lines[0], state)
  })
  lines('due in fila, e uno per strada', [], ({ people, coming }) => { assert.deepEqual([people.length, coming.length], [2, 1]) })
  lines('una cassa che non c’è', ['CL-140'], (line, state) => { state.lines.push({ checkout: state.nextId - 1, people: [], coming: [line.coming.pop()!] }) })
  lines('una fila vuota', ['CL-140', 'CL-90'], (line, state) => { state.lines.push({ ...line, checkout: 999, people: [], coming: [] }) })
  lines('due file scambiate di posto', ['CL-90', 'CL-140'], (line, state) => { state.lines.unshift({ checkout: 999, people: [], coming: [line.coming.pop()!] }) })
  lines('uno in fila due volte', ['CL-90'], ({ people, coming }) => { coming.push(people[0].who) })
  lines('uno che non è nel lotto', ['CL-90'], ({ coming }) => { coming.push(999) })
  lines('il proprietario in fila', ['CL-90'], ({ coming }, state) => { coming.push(state.people[0].id) })
  lines('in fila da un’ora che deve ancora venire', ['CL-90'], ({ people }, state) => { people[0] = { ...people[0], since: state.now + 1 } })
  lines('fermo al posto di un altro, e nessuno lo sveglia', ['CL-90'], ({ people }) => { people.reverse() })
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
  breaks('un passo che dura un attimo più del passo più lungo', ['PA-37'], ({ state, owner }) => { setWake(state, 'person', owner, owner.since + 401) })
  breaks('un passo che non finisce prima di domani', ['sveglie', 'PA-37'], ({ state, owner }) => { setWake(state, 'person', owner, owner.since + 1_440_001) })
  // un pacco da meno di 500 € arriva in un'ora: più in là non può
  for (const [what, arrives, rules] of [['fra un’ora', 60_000, []], ['un attimo dopo', 60_001, ['CO-56']], ['fra più di un giorno', 1_440_001, ['CO-56']]] as const) {
    breaks(`una sagoma che arriva ${what}`, rules, ({ state }) => {
      const ghost = addFurniture(state, { model: 'wall-shelf-small', place: { ...at(2, 2), facing: 2 }, paid: 0, state: 'ghost' })
      setWake(state, 'furniture', ghost, state.now + arrives)
    })
  }
  breaks('un camion che sta arrivando e si sveglia prima della sua consegna', ['sveglie', 'ME-35'], ({ state }) => { Object.assign(state.truck, { doing: 'coming', since: state.now }) })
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
  breaks('lo stesso lavoro due volte', ['PA-128'], ({ state, task }) => { state.tasks.push({ ...task, id: newId(state) }) })
  breaks('il primo della lista non è cominciato', ['PA-32'], ({ task }) => { task.toFill = null })
  const wait = (state: State, work: TaskState['work'], rest: Partial<TaskState> = {}): void => { state.tasks.push({ id: newId(state), work, who: state.tasks[0].who, trips: [], toFill: null, ...rest }) }
  breaks('uno che aspetta è a posto', [], ({ state }) => { wait(state, { kind: 'store' }) })
  breaks('due «Servi»', ['PA-34'], ({ state, shelf }) => { wait(state, { kind: 'serve', station: shelf.id }); wait(state, { kind: 'serve', station: state.furniture[0].id }) })
  breaks('un «Servi» che aspetta, e un altro dietro', ['PA-34'], ({ state, shelf }) => { wait(state, { kind: 'serve', station: shelf.id }); wait(state, { kind: 'store' }) })
  breaks('uno che aspetta parla di un arredo che non c’è', ['PA-129'], ({ state }) => { wait(state, { kind: 'build', furniture: 999 }) })
  breaks('uno che aspetta tiene da parte della merce, e quella merce non c’è', ['PA-129', 'CO-64', 'ME-06', 'ME-66'], ({ state }) => { wait(state, { kind: 'store' }, { trips: [{ product: 'rice', take: [{ place: { at: 'atDock', crate: 0 }, units: 1 }], put: [{ place: { at: 'atDock', crate: 1 }, units: 1 }] }] }) })
  breaks('un incarico che non si può più fare: il pacco è già montato', ['CO-64', 'PA-38'], ({ parcel }) => { parcel.state = 'ready' })
  breaks('un gesto senza un incarico', ['CO-64'], ({ state }) => { state.tasks.pop() })
  breaks('un pacco girato e spostato di nascosto: lui lavora ancora dov’era', ['CO-64', 'ricavato'], ({ parcel }) => { parcel.place = { ...at(5, 9), facing: 2 } })
  breaks('lavora a un altro arredo', ['CO-64'], ({ owner, shelf }) => { owner.gesture = { kind: 'build', furniture: shelf.id } })
  breaks('lavora mentre cammina', ['CO-64', 'PA-37'], ({ owner }) => { owner.from = owner.cell + 1 })
  breaks('lavora girato dall’altra parte', ['CO-64'], ({ owner }) => { owner.facing = ((owner.facing + 2) % 4) as Facing })
  breaks('lavora senza una sveglia: non finirebbe mai', ['sveglie', 'CO-64'], ({ owner }) => { owner.wake = null })
  breaks('finirebbe un attimo dopo, con più lavoro fatto di quanto ne serve', ['CO-64'], ({ state, owner }) => { setWake(state, 'person', owner, owner.wake! + 1) })
  breaks('due incarichi con lo stesso id', ['id', 'PA-128'], ({ state, task }) => { state.tasks.push({ ...task }) })
  // il lavoro già fatto: su un pacco, e meno di quanto ce ne vuole in tutto (15 minuti)
  for (const [what, built, rules] of [['un montaggio già finito, su un pacco', 15_000, ['CO-62']], ['meno di niente', -1, ['CO-62']], ['quasi finito', 14_999, []], ['mai cominciato', 0, []]] as const) {
    breaks(what, rules, ({ state, parcel }) => { order(state, { do: 'owner.stop' }); parcel.built = built })
  }
  breaks('del lavoro già fatto su un arredo pronto', ['CO-62'], ({ shelf }) => { shelf.built = 1_000 })
})

test('un controllo sugli avvisi si accorge di due aperti per lo stesso problema, e di uno che finisce prima di cominciare', () => {
  /** Un avviso scritto a mano: manca la pasta, da cinque minuti. */
  const add = (state: State, more: Partial<NoticeState> = {}): void => {
    state.notices.push({ id: newId(state), code: 'product.missing', about: 'penne', data: { then: 'order' }, since: state.now - 5_000, until: null, read: false, ...more } as NoticeState)
  }
  breaks('due aperti per la pasta', ['SC-125'], ({ state }) => { add(state); add(state) })
  breaks('uno aperto e uno finito', [], ({ state }) => { add(state, { until: state.now }); add(state) })
  breaks('due prodotti', [], ({ state }) => { add(state); add(state, { about: 'rice' } as Partial<NoticeState>) })
  breaks('due giorni chiusi sono due notizie', [], ({ state }) => { for (const day of [1, 2]) add(state, { code: 'day.closed', about: null, data: { day, money: 0 } } as Partial<NoticeState>) })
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
  breaks('dove deve tornare la merce ce n’è di un altro prodotto', CARRYING, ['ME-07', 'ME-06'], ({ state }) => { state.dock[0] = { product: 'rice', units: 1 }; count(state, 'rice', 1) })
  breaks('chi lavora non sa da dove viene ciò che ha in mano', CARRYING, ['ME-07'], ({ owner }) => { owner.goods.push({ ...owner.goods.pop()!, home: null }) })
  breaks('un cliente che saprebbe dove rimettere la sua spesa', GOING, ['ME-07'], ({ state }) => {
    const customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(5, 5)), facing: 0 })
    setWake(state, 'person', customer, state.now + 5_000)
    customer.goods.push({ product: 'rice', units: 1, home: { at: 'atDock', crate: 2 } })
    count(state, 'rice', 1)
  })
  breaks('lo stesso posto promesso a due prodotti, un pezzo di troppo, e non sa dove portarlo', CARRYING, ['ME-07', 'ME-13', 'ME-65', 'ME-66'], ({ state, owner }) => { owner.goods.push({ product: 'rice', units: 1, home: { at: 'atDock', crate: 0 } }); count(state, 'rice', 1) })
  breaks('lo porta in un arredo che non è pronto', CARRYING, ['ME-06', 'ME-66'], ({ state }) => { state.furniture.at(-2)!.state = 'parcel' })
  breaks('del latte in un ripiano normale: di posto per lui non ce n’è', CARRYING, ['ME-07', 'ME-66'], ({ state, owner, task }) => {
    owner.goods.splice(0, 1, { ...owner.goods[0], product: 'fresh-milk' })
    task.trips = [{ ...task.trips[0], product: 'fresh-milk' }]
    count(state, 'penne', -24)
    toDock(state, 3, 'fresh-milk', 24)
    state.dock[3] = null
  })
  breaks('il cartellino è cambiato, e nessuno gliel’ha detto', CARRYING, ['ME-66'], ({ penne }) => { penne.label = 'rice' })
  breaks('ne ha in mano meno di quanti ne deve posare', CARRYING, ['ME-58'], ({ state, owner }) => { owner.goods[0].units--; count(state, 'penne', -1) })
  const rice = { product: 'rice', take: [{ place: { at: 'atDock', crate: 1 }, units: 1 }], put: [{ place: { at: 'atDock', crate: 2 }, units: 1 }] } as const
  breaks('un terzo collo', GOING, ['ME-58'], ({ task }) => { task.trips = [...task.trips, rice, rice] })
  breaks('va a prendere due colli insieme', GOING, ['ME-58'], ({ task }) => { task.trips = [...task.trips, rice] })
  breaks('un viaggio che non porta niente da nessuna parte', GOING, ['ME-66'], ({ task }) => { task.trips = [] })
  // anche da soli, senza gli altri controlli: prima di aprire una partita si guardano solo loro
  const refused = (spoil: (shop: ReturnType<typeof stockingShop>) => void): string | undefined => {
    const shop = stockingShop(CARRYING)
    spoil(shop)
    return whyNotPlay(shop.state)?.rule
  }
  assert.equal(refused(() => {}), undefined)
  assert.equal(refused(({ state }) => { state.dock[0] = { product: 'penne', units: 1 } }), 'ME-07', 'un collo ne ha 24, e in mano ne ha 24')
  assert.equal(refused(({ state, owner }) => { owner.goods[0].units = 5; state.dock[0] = { product: 'rice', units: 1 } }), 'ME-07', 'lì adesso c’è del riso')
  assert.equal(refused(({ owner }) => { owner.goods.splice(0, 1, { product: 'penne', units: 5, home: { at: 'inStockroom', furniture: 999, shelf: 1 } }) }), 'ME-07', 'l’arredo non c’è più')
  // a metà di un gesto anche il viaggio deve andare ancora bene: finito quello, la merce non saprebbe dove andare
  const { state, owner, penne } = stockingShop(GOING)
  while (!owner.gesture) pass(state, 1)
  assert.equal(whyNotPlay(state), null)
  penne.label = 'rice'
  assert.equal(whyNotPlay(state)?.rule, 'CO-64')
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
    state.notices.push({ id: state.people[0].id, code: 'day.closed', about: null, data: { day: 1, money: 0 }, since: state.now, until: null, read: false })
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
