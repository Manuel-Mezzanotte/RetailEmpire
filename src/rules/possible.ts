// Una partita che può andare avanti (docs/tecnica/salvataggi.md, 3). Un file fatto bene può raccontarne una che non può esistere: due cose
// con lo stesso id, una sagoma che non aspetta niente, un arredo fuori dalla griglia. Aprendola il gioco si fermerebbe, subito o dopo ore;
// salvandola prenderebbe il posto di una buona. Per questo si guarda sia prima di aprire sia prima di salvare (PA-119).
//
// Qui sta solo ciò che ferma una partita, o che non si aggiusta più da sé. Un conto che non torna no: la partita va avanti (regole.md, 12).
import { AVATARS, CARRIED_BY_HAND, DAY, FLOORS, HOUR, HOURS_KEPT, LOTS, PAPER_BAGS, START_TIME, SYMBOLS, getFurniture, getGoods, getStructure, holds, misfit } from '../catalog'
import { cellFrom, type CatalogId, type Edge, type Id } from '../shared/basics'
import { TINTS } from '../shared/tints'
import { isInPlace, waitsAt } from './checkout/line'
import { cashierOf } from './checkout/serve'
import { lineSpots } from './checkout/spots'
import { isBrowsing, looksHere } from './customers/browse'
import { isLending, lendsHere } from './customers/lend'
import { NEIGHBOURS } from './customers/neighbourhood'
import { goesOnHere, isShopping } from './customers/shopping'
import { wantOf } from './customers/wants'
import { handsOf, heldOf, tripsOf } from './goods/hands'
import { isHome } from './goods/last-bags'
import { sumOf } from './goods/parts'
import { homesOf, pickedFrom } from './goods/reserved'
import { capacityOf, contentsOf, keyOf, samePlace } from './goods/stay'
import { nextTurn } from './hours/opening'
import { isWeek } from './hours/week'
import { closedWays, trialOf, withoutSpace } from './placement/ways'
import { FLOOR_CELLS, cellsAcross, edgesFrom, onGrid } from './plan/cells'
import { isCheckout } from './plan/kinds'
import { areaOf, canStand, hasFloor, planOf } from './plan/plan'
import { canonical } from './saves/canonical'
import { findById, type Handling, type PersonState, type State, type VisitState } from './state'
import { isWaiting } from './tasks/job'
import { carryingFor, nextFor } from './tasks/jobs'
import { crateNow, taskOf, tasksOf, underway } from './tasks/list'
import { isSettled } from './tasks/loads'
import { isDoing } from './tasks/tasks'
import { isHandling } from './tasks/trips'
import { dayOf, startOf } from './time/clock'
import { gather } from './time/wakes'
import { snapshot } from './view/snapshot'
import { walkersOf } from './walk/walk'

/** Ciò che non torna: quale regola, che cosa, con quali numeri. */
export interface Problem { readonly rule: string; readonly says: string }
export type Check = (state: State) => Iterable<Problem>

/** Perché quella partita non può andare avanti; `null` se può. L'ordine conta: ogni controllo si fida di quelli prima. */
export function whyNotPlay(state: State): Problem | null {
  for (const one of POSSIBLE) for (const problem of one(state)) return problem
  // una rete per ciò a cui nessun controllo ha pensato: se la vista non la sa raccontare si ferma qui, invece che dopo
  snapshot(state)
  return null
}

/** Ogni id è unico, in ordine e minore del contatore. Gli incarichi stanno nell'ordine scelto dal giocatore (PA-128). */
function* idsUnique(state: State): Iterable<Problem> {
  const seen = new Set<number>()
  for (const [name, things] of [['arredi', state.furniture], ['consegne', state.deliveries], ['persone', state.people], ['incarichi', state.tasks], ['avvisi', state.notices]] as const) {
    let last = 0
    for (const { id } of things) {
      if ((id <= last && things !== state.tasks) || id >= state.nextId || seen.has(id)) yield { rule: 'id', says: `${name}: ${id} dopo ${last}, e il contatore è a ${state.nextId}` }
      seen.add(id)
      last = id
    }
  }
}

/** Il proprietario c'è, ed è uno (PA-31). */
function* ownerIsHere({ people }: State): Iterable<Problem> {
  const many = people.filter(({ kind }) => kind === 'owner').length
  if (many !== 1) yield { rule: 'PA-31', says: `i proprietari sono ${many}` }
}

/** L'ora può esistere (PA-28), e il conto aperto e la mezzanotte che si aspetta sono quelli di oggi (PA-50). */
function* timeRuns({ now, midnight, money: { days } }: State): Iterable<Problem> {
  const today = dayOf(now), open = days.length > 0 ? days[days.length - 1].day : null
  if (now < START_TIME) yield { rule: 'PA-28', says: `sono le ${now}, e la prima partita comincia alle ${START_TIME}` }
  if (midnight.wake !== startOf(today + 1)) yield { rule: 'PA-50', says: `è il giorno ${today}, e la mezzanotte che si aspetta è a ${midnight.wake}` }
  if (open !== today) yield { rule: 'PA-50', says: `è il giorno ${today}, e il conto aperto è del giorno ${open}` }
}

/** Le vendite: i giorni sono in fila fino a oggi, e le settimane vengono prima; i prodotti in ordine di nome, perché si aggiungono così (SO-77). */
function* salesRun({ now, history: { sales: { days, weeks } } }: State): Iterable<Problem> {
  const today = dayOf(now), isInOrder = (list: readonly (number | string)[]): boolean => list.every((one, index) => index === 0 || list[index - 1] < one)
  if (days.length === 0 || days.some(({ day }, index) => day !== today - days.length + 1 + index) || !isInOrder([...weeks.map(({ from }) => from), days[0].day]) || (weeks[0]?.from ?? 1) < 1) {
    yield { rule: 'SO-77', says: `è il giorno ${today}, e le vendite sono delle settimane ${weeks.map(({ from }) => from).join(', ')} e dei giorni ${days.map(({ day }) => day).join(', ')}` }
  }
  for (const { goods } of [...weeks, ...days]) {
    if (!isInOrder(goods.map(({ product }) => product)) || goods.some(({ units, income }) => units < 1 || income < 0)) yield { rule: 'SO-77', says: `non si possono essere venduti ${JSON.stringify(goods)}` }
  }
}

/** Le ore che si conservano sono degli ultimi giorni finiti, senza buchi, e ogni giorno le ha in ordine (SO-77). */
function* hoursRun({ now, history: { hours } }: State): Iterable<Problem> {
  const yesterday = dayOf(now) - 1, { length } = hours
  if (length > HOURS_KEPT || hours.some(({ day, hours: its }, index) => day !== yesterday - length + 1 + index || its.some(({ hour }, place) => hour >= DAY / HOUR || (place > 0 && its[place - 1].hour >= hour)))) {
    yield { rule: 'SO-77', says: `è il giorno ${yesterday + 1}, e le ore sono dei giorni ${hours.map(({ day, hours: its }) => `${day} (${its.map(({ hour }) => hour).join(', ')})`).join('; ')}` }
  }
}

/** L'orario può esistere (PA-58), e il negozio sa quando apre o quando chiude (PA-61): se no resterebbe così per sempre. */
function* shopTurns(state: State): Iterable<Problem> {
  const { state: stage, week, wake } = state.shop
  if (!isWeek(week)) yield { rule: 'PA-58', says: `l'orario è ${JSON.stringify(week)}` }
  else if (wake !== nextTurn(state)) yield { rule: 'PA-61', says: `il negozio è «${stage}», la sua sveglia è a ${wake} e la prossima fascia a ${nextTurn(state)}` }
}

/**
 * Ogni persona ha una sveglia, tranne chi lavora quando è fermo, chi serve e non ha nessuno davanti, e chi aspetta in fila; ogni sagoma ne ha una, gli altri arredi no. Il camion mentre arriva non
 * ne ha: lo ferma la consegna. Nessuna è nel passato (regole.md, 2), né più lontana di un giorno per chi è a metà di qualcosa, se no un
 * passo o un pacco non finirebbero mai. Quanto dura davvero lo guarda check.ts: i minuti di oggi possono non essere quelli di quando si è
 * salvato (salvataggi.md, 3).
 */
function* wakesRing(state: State): Iterable<Problem> {
  for (const person of state.people) {
    const { id, kind, since, wake, from, goal, gesture } = person
    const task = taskOf(state, person), still = kind !== 'customer' && from === null && goal === null && gesture === null && !task
    const waits = from === null && goal === null && (waitsAt(state, person) !== null || (gesture === null && task?.work.kind === 'serve'))
    if (still !== (wake === null) && !waits) yield { rule: 'sveglie', says: `${kind} ${id} ${still ? 'è fermo, e ha una sveglia' : 'non ha una sveglia'}` }
    if ((from !== null || gesture) && wake !== null && wake > since + DAY) yield { rule: 'sveglie', says: `${kind} ${id} è a metà di qualcosa da ${since}, e finisce a ${wake}: più di un giorno dopo` }
  }
  for (const { id, model, wake, state: stage } of state.furniture) {
    if ((stage === 'ghost') !== (wake !== null)) yield { rule: 'sveglie', says: `${model} ${id} è ${stage}, e ${wake === null ? 'non aspetta niente' : 'aspetta un pacco'}` }
    if (wake !== null && wake > state.now + DAY) yield { rule: 'CO-56', says: `${model} ${id} arriva a ${wake}, fra più di un giorno: adesso è ${state.now}` }
  }
  const { doing, wake } = state.truck
  if (doing === 'coming' && wake !== null) yield { rule: 'sveglie', says: `il camion sta arrivando, e ha una sveglia a ${wake}` }
  for (const { at, bell, order } of gather(state).pending()) {
    if (at < state.now) yield { rule: 'sveglie', says: `${bell} ${order} doveva suonare a ${at}, adesso è ${state.now}` }
    if (order >= state.nextOrder) yield { rule: 'sveglie', says: `${bell} ha il numero ${order}, e il contatore è a ${state.nextOrder}` }
  }
}

const CELLS = FLOORS * FLOOR_CELLS
const isCell = (cell: number): boolean => cell >= 0 && cell < CELLS
/** Caselle scritte a tratti: la prima e quante, tutte nella griglia. *Perché prima di contarle:* un tratto lungo un miliardo finirebbe la memoria. */
const areRuns = (runs: readonly number[]): boolean =>
  runs.length > 0 && runs.length % 2 === 0 && runs.every((value, at) => (at % 2 === 0 ? isCell(value) : value > 0 && isCell(runs[at - 1] + value - 1)))
const isEdge = (edge: Edge, width = 1): boolean => edgesFrom(edge, width).every((one) => cellsAcross(one).some(isCell))

/** L'edificio sta nella griglia: su questi numeri si costruisce la pianta. */
function* buildingFits({ plan: { lots, rooms, pieces, crates, truckWay, bought, floorTints, wallTints }, dock }: State): Iterable<Problem> {
  for (const [index, lot] of lots.entries()) if (LOTS[lot] === undefined || lot !== (index === 0 ? 0 : Math.max(lot, lots[index - 1] + 1))) yield { rule: 'CO-14', says: `il terreno ${lot} non c'è, o non è al suo posto: ${lots.join(', ')}` }
  for (const [index, { cells }] of rooms.entries()) if (!areRuns(cells)) yield { rule: 'CO-07', says: `la stanza ${index + 1} non sta nella griglia` }
  for (const { paid, cells } of bought) if (!areRuns(cells)) yield { rule: 'CO-23', says: `le caselle pagate ${paid} non stanno nella griglia` }
  for (const { edge, piece } of pieces) if (!isEdge(edge, getStructure(piece).width ?? 1)) yield { rule: 'CO-29', says: `${piece} in (${edge.col}, ${edge.row}), piano ${edge.floor}, non sta nella griglia` }
  // uno in più ce n'è solo quando serve alle ultime buste (ME-113)
  if ((dock.length !== crates.length && dock.length !== crates.length + 1) || !crates.every(isCell)) yield { rule: 'ME-43', says: `i posti dello scarico sono ${dock.length}, nelle caselle ${crates.join(', ')}` }
  if (!areRuns(truckWay)) yield { rule: 'CO-87', says: 'la via del camion non sta nella griglia' }
  if (!floorTints.every(({ cell }) => isCell(cell)) || !wallTints.every(({ edge }) => isEdge(edge))) yield { rule: 'CO-113', says: 'una tinta è fuori dalla griglia' }
}

/** Il simbolo, i colori e gli avatar sono fra quelli che ci sono (PA-20, PA-21, PA-23): se no si fermerebbe chi li disegna. */
function* looksExist({ shop: { symbol, main, second }, people, plan: { floorTints, wallTints } }: State): Iterable<Problem> {
  if (symbol < 0 || symbol >= SYMBOLS) yield { rule: 'PA-20', says: `il simbolo ${symbol} non c'è` }
  for (const tint of [main, second, ...floorTints.map((spot) => spot.tint), ...wallTints.flatMap(({ tints }) => tints)]) {
    if (tint !== null && TINTS[tint] === undefined) yield { rule: 'PA-21', says: `il colore ${tint} non c'è` }
  }
  for (const { id, kind, look } of people) if (look < 0 || (kind === 'owner' && look >= AVATARS)) yield { rule: 'PA-23', says: `${kind} ${id}: l'aspetto ${look} non c'è` }
}

/** Ogni arredo sta tutto nella griglia, in un piano che c'è (CO-03), e in negozio si può entrare (CO-32). */
function* furnitureFits(state: State): Iterable<Problem> {
  const plan = planOf(state)
  if (!plan.doors.some(({ entrance }) => entrance)) yield { rule: 'CO-32', says: 'non c’è nessun ingresso' }
  for (const { id, model, place } of state.furniture) {
    const { at, width, depth } = areaOf(model, place)
    if (!onGrid(at) || !onGrid({ ...at, col: at.col + width - 1, row: at.row + depth - 1 }) || !hasFloor(plan, at.floor)) {
      yield { rule: 'CO-03', says: `${model} ${id} è in (${at.col}, ${at.row}), piano ${at.floor}, fuori dalla griglia` }
    }
  }
}

/**
 * Davanti a ogni arredo c'è spazio, e tutte le vie sono aperte: la posa non lascia fare altro (CO-47, CO-51). *Perché ferma:* chi resta
 * chiuso non saprebbe dove spostarsi (CO-50).
 */
function* waysOpen(state: State): Iterable<Problem> {
  const trial = trialOf(planOf(state)), lacking = withoutSpace(trial), { furniture, entrance, dock } = closedWays(trial)
  for (const { piece: { id, model }, side } of lacking) yield { rule: 'CO-47', says: `${model} ${id} non ha spazio, ${side}` }
  for (const { id, model } of furniture.filter((piece) => !lacking.some((other) => other.piece === piece))) yield { rule: 'CO-51', says: `a ${model} ${id} non arriva chi deve` }
  if (entrance) yield { rule: 'CO-51', says: 'dalla strada non si arriva a tutti gli ingressi' }
  if (dock) yield { rule: 'CO-51', says: 'dallo scarico non si arriva al retro' }
}

/** Nessuna persona dentro un arredo o un muro, e nemmeno dove non può andare (CL-78, CO-12). */
function* peopleStand(state: State): Iterable<Problem> {
  const plan = planOf(state)
  for (const person of state.people) {
    const { id, kind, cell, from, goal } = person, { col, row, floor } = cellFrom(cell)
    if (!canStand(plan, cell, walkersOf(person))) yield { rule: 'CL-78', says: `${kind} ${id} è in (${col}, ${row}), piano ${floor}, dove non può stare` }
    if (![from, goal].every((one) => one === null || isCell(one))) yield { rule: 'CL-78', says: `${kind} ${id} viene da ${from} e va a ${goal}, e una non è una casella` }
  }
}

/** Nessun ripiano, modulo o posto ha più pezzi di quanti ce ne stanno (ME-15, ME-43), né merce o un cartellino che lì non possono stare (ME-16…18). */
function* goodsFit(state: State): Iterable<Problem> {
  for (const { id, model, shelves } of state.furniture) for (const [index, { label, product, units }] of shelves.entries()) {
    const entry = getFurniture(model), where = `${model} ${id}, ripiano ${index + 1}`
    if ((product === null) !== (units === 0) || units < 0) yield { rule: 'ME-15', says: `${where}: ${units} pezzi di ${product}` }
    else if (product !== null && units > holds(entry, getGoods(product))) yield { rule: 'ME-15', says: `${where}: ${units} × ${product}, ce ne stanno ${holds(entry, getGoods(product))}` }
    for (const goods of new Set([label, product])) {
      const why = goods === null ? null : misfit(entry, getGoods(goods))
      if (why) yield { rule: 'ME-16', says: `${where}: ${goods} lì non può stare, ${why.code}` }
    }
  }
  for (const [index, spot] of state.dock.entries()) if (spot && (spot.units < 1 || spot.units > getGoods(spot.product).crate)) {
    yield { rule: 'ME-43', says: `scarico, posto ${index + 1}: ${spot.units} × ${spot.product}, un collo ne ha ${getGoods(spot.product).crate}` }
  }
  const extra = state.plan.crates.length, last = state.dock[extra]
  if (last === null ? !isHome(state, extra) : last && last.product !== PAPER_BAGS) yield { rule: 'ME-43', says: `il posto in più dello scarico è di ${last?.product ?? 'nessuno'}, ed è solo per le buste` }
}

/** Nessuno tiene in mano zero pezzi: chi li ha posati tutti passa di nuovo da un ingresso (CO-12). E una consegna scesa tutta non c'è più. */
function* nothingEmpty({ people, deliveries }: State): Iterable<Problem> {
  for (const { id, goods } of [...people, ...deliveries]) for (const { product, units } of goods) {
    if (units < 1) yield { rule: 'ME-01', says: `${id} ha ${units} × ${product}` }
  }
  for (const { id, wake, goods } of deliveries) if (wake === null && goods.length === 0) yield { rule: 'ME-01', says: `la consegna ${id} è scesa tutta, ed è ancora lì` }
}

/** Chi lavora sa da dove ha preso ciò che ha in mano, e lì il posto c'è ancora (ME-07). Un cliente non lo rimette a posto. */
function* handsHold(state: State): Iterable<Problem> {
  for (const person of state.people) {
    const { id, kind } = person
    for (const { product, home } of person.goods) if ((home === null) !== (kind === 'customer')) {
      yield { rule: 'ME-07', says: `${kind} ${id} ha ${product}, ${home ? `da rimettere in ${home.at} ${keyOf(home)}` : 'e non sa da dove viene'}` }
    }
    for (const { place, product, units } of homesOf(person).values()) {
      const there = contentsOf(state, place), where = `${place.at} ${keyOf(place)}`
      if (!there || (there.product ?? product) !== product || there.units + units > capacityOf(state, place, product)) {
        yield { rule: 'ME-07', says: `${kind} ${id} ha ${units} × ${product} di ${where}, dove ${there ? `ci sono ${there.units} × ${there.product}` : 'non c’è più niente'}` }
      }
    }
  }
}

/**
 * La lista di chi lavora (PA-128): mai due lavori uguali, un solo «Servi», che se aspetta è l'ultimo (PA-34). Uno che aspetta non tiene da
 * parte niente, tranne il collo già preso per lui o che si sta andando a prendere con un altro, e il suo arredo c'è ancora (PA-129). I colli sono
 * due al massimo (ME-58), se ne prende uno per volta, e i loro pezzi sono davvero in mano.
 */
function* listsHold(state: State): Iterable<Problem> {
  for (const person of state.people) {
    const list = tasksOf(state, person), wrong = (rule: string, what: string): Problem => ({ rule, says: `la lista di ${person.kind} ${person.id}: ${what}` })
    if (new Set(list.map(({ work }) => canonical(work))).size < list.length) yield wrong('PA-128', 'lo stesso lavoro c’è due volte')
    const serving = list.findIndex(({ work }) => work.kind === 'serve')
    if (serving > 0 && serving < list.length - 1) yield wrong('PA-34', '«Servi» aspetta, e non è l’ultimo')
    if (list.filter(({ work }) => work.kind === 'serve').length > 1) yield wrong('PA-34', 'c’è più di un «Servi»')
    const trips = tripsOf(state, person), { of } = handsOf(person.goods, trips), isCarrying = list.length > 0 && carryingFor(list[0].work) !== null
    if (trips.length > CARRIED_BY_HAND) yield wrong('ME-58', `i colli sono ${trips.length}`)
    if (trips.filter(({ take }) => take.length > 0).length > 1) yield wrong('ME-58', 'sta andando a prendere due colli insieme')
    for (const [index, trip] of trips.entries()) {
      if (trip.put.length === 0 || heldOf(trip) < 0 || sumOf(of[index]) !== heldOf(trip)) yield wrong('ME-58', `del suo collo di ${trip.product} ha in mano ${sumOf(of[index])} pezzi, e dovrebbero essere ${heldOf(trip)}`)
    }
    for (const { id, work, trips: its } of list) if (its.length > 0 && !carryingFor(work)) yield wrong('PA-129', `l'incarico ${id} è «${work.kind}», e tiene da parte della merce`)
    for (const { id, work, trips: its } of list.slice(1)) {
      if (its.some((trip) => heldOf(trip) <= 0 && !(isCarrying && trips.length > 1))) yield wrong('PA-129', `l'incarico ${id} aspetta, e tiene da parte della merce che nessuno sta andando a prendere`)
      const furniture = 'furniture' in work ? work.furniture : 'station' in work ? work.station : null
      if (furniture !== null && !findById(state.furniture, furniture)) yield wrong('PA-129', `l'incarico ${id} parla dell'arredo ${furniture}, che non c'è più`)
    }
  }
}

/**
 * Ogni incarico è di una persona che c'è, e ognuna ne ha uno solo in corso (PA-32). Chi fa un gesto fa quello che il suo incarico chiede adesso
 * (CO-64): finendone un altro la merce non ci sarebbe, o non ci starebbe. Uno scontrino cominciato va avanti anche se l'incarico è un altro
 * (PA-33). Del montaggio già fatto ce l'ha solo un pacco (CO-62). Di chi prende o posa conta che cosa, non da quale casella: finisce lo stesso,
 * e chi ha salvato prima di un aggiornamento può averlo cominciato da dove allora si poteva (ME-104). Da dove si fa lo guarda `check.ts`.
 */
function* workGoesOn(state: State): Iterable<Problem> {
  for (const { id, who } of state.tasks) if (!findById(state.people, who)) yield { rule: 'PA-32', says: `l'incarico ${id} è di ${who}, che non c’è` }
  for (const task of underway(state)) {
    const { id, who, toFill } = task, person = findById(state.people, who)
    if (!person) continue
    if (toFill === null) yield { rule: 'PA-32', says: `l'incarico ${id} di ${who} è il primo della lista, e non è cominciato` }
    // chi serve e aspetta non ha una sveglia: con un cliente davanti resterebbe fermo per sempre
    const waits = person.wake === null && person.gesture === null, next = waits ? nextFor(state, person, task) : null
    if (waits && !(next && isWaiting(next))) yield { rule: 'PA-34', says: `${who} è fermo, e il suo incarico ${id} gli chiede di fare qualcosa` }
  }
  for (const person of state.people) if (person.gesture && !person.visit) {
    const { id, kind, from, gesture } = person, task = taskOf(state, person)
    if (isShopping(gesture) || isLending(gesture)) yield { rule: 'CO-64', says: `${kind} ${id} fa ${gesture.kind}, come un cliente` }
    if (gesture.kind === 'scan') {
      const customer = findById(state.people, gesture.customer), first = state.lines.find(({ checkout }) => checkout === gesture.checkout)?.people[0]
      if (from !== null || !customer || first?.who !== customer.id || !isInPlace(state, customer)) yield { rule: 'PA-33', says: `${id} fa lo scontrino di ${gesture.customer}, che non è davanti alla cassa ${gesture.checkout}` }
      continue
    }
    const fits = task && isSettled(state, person), next = fits && nextFor(state, person, task)
    if (from !== null || !fits || !(isHandling(gesture) ? isOnTrip(state, person, gesture) : next && isDoing(person, next))) yield { rule: 'CO-64', says: `${kind} ${id} fa ancora ${gesture.kind}, e non dovrebbe` }
  }
  for (const { id, model, state: stage, built } of state.furniture) {
    if (built < 0 || (built > 0 && stage !== 'parcel')) yield { rule: 'CO-62', says: `${model} ${id} è ${stage}, con ${built} di montaggio già fatto` }
  }
}

/** Se è una parte di ciò che resta da fare del collo di cui si occupa adesso: prima si prende tutto, poi si posa. */
function isOnTrip(state: State, person: PersonState, { kind, product, parts }: Handling): boolean {
  const trip = crateNow(state, person)?.trip
  if (trip?.product !== product || kind !== (trip.take.length > 0 ? 'take' : 'put')) return false
  return parts.length > 0 && canonical(trip[kind].filter(({ place }) => parts.some((part) => samePlace(part.place, place)))) === canonical(parts)
}

/**
 * Il prossimo cliente arriva entro un giorno, e solo a negozio aperto (PA-68). Ogni gruppo abita davvero nel quartiere, e nel lotto c'è una volta
 * sola (CL-02); un passante della fase 1 è il numero tale di quel giorno, e nemmeno lui c'è due volte (CL-14).
 */
function* visitorsCome(state: State): Iterable<Problem> {
  const { visits: { wake, late }, shop, now, people } = state, seen = new Set<string>()
  if (wake !== null && (shop.state !== 'open' || wake > now + DAY)) yield { rule: 'CL-13', says: `il negozio è «${shop.state}», adesso è ${now}, e il prossimo cliente è a ${wake}` }
  for (const { id, visit } of people) if (visit) {
    const { group, day, party } = visit, who = party ? `il gruppo ${group}` : `il passante ${group} del giorno ${day}`
    if (day > dayOf(now) || seen.has(who)) yield { rule: 'CL-14', says: `${id} è ${who}, che ${seen.has(who) ? 'c’è già' : 'deve ancora venire'}` }
    if (party && (!isNeighbour(group) || party.people < 1)) yield { rule: 'CL-02', says: `${id} è ${who}, che non c’è, o è di ${party.people} persone` }
    seen.add(who)
  }
  for (const { group } of late) if (!isNeighbour(group)) yield { rule: 'CL-02', says: `deve arrivare il gruppo ${group}, che non c’è` }
}
const isNeighbour = (group: number): boolean => group >= 0 && group < NEIGHBOURS

/** I ricordi sono di gruppi che ci sono, uno a testa; le visite finite hanno l'id di chi non c'è più (CL-132). In ordine, perché si cercano così. */
function* pastHolds({ groups, history: { visits }, people, nextId }: State): Iterable<Problem> {
  for (const [name, list, until] of [['i ricordi', groups, NEIGHBOURS], ['le visite finite', visits, nextId]] as const) {
    let last = -1
    for (const { id } of list) {
      if (id <= last || id >= until) yield { rule: 'CL-132', says: `${name}: ${id} dopo ${last}, e si arriva a ${until}` }
      last = id
    }
  }
  for (const { id, group, people: many } of visits) {
    if (!isNeighbour(group) || many < 1 || findById(people, id)) yield { rule: 'CL-132', says: `la visita finita ${id} è del gruppo ${group}, di ${many} persone: non può essere` }
  }
}

/** Un simile sta al posto di un articolo della lista, uno per uno (CL-52), e l'acquisto d'impulso non era in lista (CL-56). */
function* extrasHold(id: Id, { list, taken, swap, swaps, impulse, leaving }: VisitState): Iterable<Problem> {
  const isListed = (product: CatalogId | null): boolean => list.some((one) => one.product === product), has = (product: CatalogId): boolean => taken.some((line) => line.product === product)
  if (list.filter(({ went }) => went === 'similar').length !== swaps.length || swaps.some(({ product, instead }) => list.find((one) => one.product === product)?.went !== 'similar' || isListed(instead) || !has(instead))) {
    yield { rule: 'CL-52', says: `${id} ha preso ${swaps.map(({ product, instead }) => `${instead} invece di ${product}`).join(', ')}, e non torna` }
  }
  const sought = swap === null ? undefined : list.find(({ product }) => product === swap)
  if (swap !== null && (leaving || (sought?.went !== 'missing' && sought?.went !== 'price'))) yield { rule: 'CL-52', says: `${id} cerca qualcosa di simile a ${swap}, e non dovrebbe` }
  if (impulse !== null && (isListed(impulse) || (leaving && !has(impulse)))) yield { rule: 'CL-56', says: `${id} prende d'impulso ${impulse}, e non dovrebbe` }
}

/**
 * Un cliente può finire ciò che sta facendo (CL-58…62): l'articolo è sulla sua lista, ha davanti il ripiano, e i pezzi che sta prendendo ci
 * sono. E chi paga ha qualcuno che lo serve (CL-86).
 */
function* shoppingGoesOn(state: State): Iterable<Problem> {
  for (const person of state.people) if (person.visit) {
    const { id, gesture, from, wake, visit, visit: { aim, leaving, party } } = person, isWanted = (product: string): boolean => wantOf(visit, product) !== null
    if (aim && !isWanted(aim.product)) yield { rule: 'CL-58', says: `${id} va a prendere ${aim.product}, che non gli serve più` }
    yield* extrasHold(id, visit)
    // ne prende uno chi non ha ancora niente, e il carrello lo riporta chi ce l'ha e se ne va
    if (party && party.errand !== null && (party.errand === 'return' ? !leaving || party.carrier !== 'cart' : leaving || party.carrier !== 'hand')) {
      yield { rule: 'CL-70', says: `${id} ha «${party.carrier}», e con cestini e carrelli deve fare ancora «${party.errand}»` }
    }
    if (!gesture) continue
    if (gesture.kind === 'pay') {
      const cashier = cashierOf(state, person)
      if (!cashier || from !== null || wake !== cashier.wake) yield { rule: 'CL-86', says: `${id} finisce di pagare a ${wake}, e chi lo serve ${cashier ? `a ${cashier.wake}` : 'non c’è'}` }
      continue
    }
    if (isLending(gesture)) {
      if (from !== null || leaving !== (gesture.kind === 'giveBack') || !lendsHere(state, person, gesture)) yield { rule: 'CL-70', says: `${id} fa ancora ${gesture.kind} all'arredo ${gesture.furniture}, e non dovrebbe` }
      else if (wake === null) yield { rule: 'CL-61', says: `${id} fa ${gesture.kind}, e non finisce mai` }
      continue
    }
    if (isBrowsing(gesture)) {
      if (from !== null || leaving || wake === null || !visit.browse || !looksHere(state, person, gesture)) yield { rule: 'CL-147', says: `${id} guarda ancora il ripiano ${gesture.shelf} di ${gesture.furniture}, e non dovrebbe` }
      continue
    }
    if (!isShopping(gesture)) { yield { rule: 'CL-58', says: `il cliente ${id} fa ${gesture.kind}` }; continue }
    const { place } = gesture
    if (from !== null || leaving || (place && !contentsOf(state, place)) || !isWanted(gesture.product) || !goesOnHere(state, person, gesture)) {
      yield { rule: 'CL-58', says: `${id} fa ancora ${gesture.kind}, e non dovrebbe` }
    } else if (wake === null) yield { rule: 'CL-61', says: `${id} fa ${gesture.kind}, e non finisce mai` }
    if (gesture.kind !== 'pick') continue
    const there = contentsOf(state, gesture.place)
    if (there?.product !== gesture.product || gesture.units < 1 || pickedFrom(state, gesture.place) > there.units) yield { rule: 'ME-05', says: `${id} prende ${gesture.units} × ${gesture.product}, e lì ci sono ${there?.units} × ${there?.product}` }
  }
}

/**
 * Una fila è di una cassa pronta, e di clienti che ci sono, ognuno in una fila sola (CL-90, CL-143). Chi aspetta senza una sveglia è al suo
 * posto. Due file non hanno mai una casella in comune (CL-91).
 */
function* linesHold(state: State): Iterable<Problem> {
  const seen = new Set<Id>()
  if (state.lines.some(({ checkout }, index) => index > 0 && state.lines[index - 1].checkout >= checkout)) yield { rule: 'CL-90', says: 'le file non sono in ordine di cassa' }
  for (const { checkout, people, coming } of state.lines) {
    const piece = findById(state.furniture, checkout)
    if (!piece || piece.state !== 'ready' || !isCheckout(piece.model)) yield { rule: 'CL-140', says: `una fila è di ${checkout}, che non è una cassa pronta` }
    if (people.length + coming.length === 0) yield { rule: 'CL-90', says: `la fila di ${checkout} è vuota, e c'è ancora` }
    for (const who of [...people.map(({ who }) => who), ...coming]) {
      if (seen.has(who) || findById(state.people, who)?.kind !== 'customer') yield { rule: 'CL-90', says: `${who} è in fila a ${checkout}, ma non c'è, o è già in un'altra fila` }
      seen.add(who)
    }
    for (const { who, since } of people) if (since > state.now) yield { rule: 'CL-90', says: `${who} è in fila da ${since}, e adesso è ${state.now}` }
  }
  for (const person of state.people) if (waitsAt(state, person) !== null && person.wake === null && !isInPlace(state, person)) {
    yield { rule: 'CL-90', says: `${person.id} aspetta in fila, ma non è al suo posto, e nessuno lo sveglia` }
  }
  const cells = [...lineSpots(planOf(state)).values()].flat()
  if (new Set(cells).size !== cells.length) yield { rule: 'CL-91', says: 'due file usano la stessa casella' }
}

export const POSSIBLE: readonly Check[] = [
  idsUnique, ownerIsHere, timeRuns, salesRun, hoursRun, shopTurns, wakesRing, buildingFits, looksExist, furnitureFits, waysOpen, peopleStand, goodsFit, nothingEmpty, handsHold,
  listsHold, workGoesOn, visitorsCome, pastHolds, shoppingGoesOn, linesHold,
]
