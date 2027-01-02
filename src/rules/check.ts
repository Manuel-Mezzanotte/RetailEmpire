// I controlli sempre accesi (docs/tecnica/regole.md, 12). Nelle prove girano dopo ogni comando e a ogni minuto di gioco, in sviluppo a
// ogni minuto. Quelli che guardano regole non ancora costruite si aggiungono con loro. I primi stanno in possible.ts: sono ciò senza cui una
// partita non può andare avanti, e online si guardano quando si apre e quando si salva.
import { CUSTOMER_TIMES, LAST_LEVEL, LEDGER_DAYS, PAYING, PRODUCTS, REMEMBERED, STEP_ASIDE, VISITS_KEPT, getGoods, getStructure, isBuilt } from '../catalog'
import type { CatalogId, Time } from '../shared/basics'
import type { Thought } from '../shared/visitors'
import { beside } from './beside'
import { scanningOf } from './checkout/serve'
import { nextArrival as nextVisitor } from './customers/arrivals'
import { roomIn, sharesOf } from './customers/carries'
import { isBrowsing } from './customers/browse'
import { worstOf } from './customers/cause'
import { isLending } from './customers/lend'
import { isShopping, shoppingLasts } from './customers/shopping'
import { inOrder, loadsOf } from './goods/arrivals'
import { everyStack } from './goods/count'
import { handsOf, tripsOf } from './goods/hands'
import { sumOf } from './goods/parts'
import { reservesOf } from './goods/reserved'
import { capacityOf, contentsOf, keyOf } from './goods/stay'
import { stow } from './goods/stow'
import { COMES, GOES, isAboard, nextArrival } from './goods/truck'
import { pointsFor, xpForNext } from './growth/levels'
import { isSomeoneInside, whyNotOpen } from './hours/opening'
import { isWithin } from './hours/week'
import { boxesOf, moneyOf } from './money/days'
import { rangeOf, tagOf } from './money/prices'
import { isEvent, isOpen, subjectOf } from './notices/notices'
import { arrange } from './placement/layout'
import { FACINGS, cellBeside, edgeNumber, edgeOf, edgesFrom, fromRuns } from './plan/cells'
import { buildPlan, planOf, roomUse } from './plan/plan'
import { structureOf } from './plan/structure'
import { waitingFor } from './plan/waiting'
import { POSSIBLE, type Check, type Problem } from './possible'
import { fingerprint } from './saves/canonical'
import { CannotOpen, pack, reread } from './saves/pack'
import { findById, type ArticleState, type DayAccount, type Gesture, type LedgerRow, type Moment, type PersonState, type State, type VisitState } from './state'
import { carryingFor, nextFor } from './tasks/jobs'
import { taskOf, underway } from './tasks/list'
import { isSettled } from './tasks/loads'
import { isDoing } from './tasks/tasks'
import { isHandling } from './tasks/trips'
import { dayOf } from './time/clock'
import { gather } from './time/wakes'
import { stepTime } from './walk/walk'

export const check = (state: State): Problem[] => CHECKS.flatMap((one) => [...one(state)])
/** I conti della merce e dei soldi. Nel gioco online sono i soli che si rifanno, a mezzanotte (regole.md, 12). */
export const checkAccounts = (state: State): Problem[] => [goodsAdd, moneyAdds, salesAdd, hoursAdd].flatMap((one) => [...one(state)])

/** Per ogni prodotto: comprati = nei sette posti + usciti (ME-02), e ogni pezzo uscito, o ogni busta, è su uno scontrino (SO-34, CL-159). */
function* goodsAdd(state: State): Iterable<Problem> {
  const held = new Map<CatalogId, number>()
  for (const { product, units } of everyStack(state)) held.set(product, (held.get(product) ?? 0) + units)
  for (const { product, bought, sold, today, billed } of state.history.goods) {
    const now = held.get(product) ?? 0
    held.delete(product)
    if (bought !== now + sold) yield { rule: 'ME-02', says: `${product}: comprati ${bought}, nei sette posti ${now}, usciti ${sold}` }
    if (billed !== sold) yield { rule: 'SO-34', says: `${product}: usciti ${sold}, sugli scontrini ${billed}` }
    if (today < 0 || today > sold) yield { rule: 'ME-09', says: `${product}: usciti oggi ${today}, da sempre ${sold}` }
  }
  if (held.size > 0) yield { rule: 'ME-02', says: `${[...held.keys()].sort((a, b) => (a < b ? -1 : 1)).join(', ')}: ci sono, ma nessuno li ha comprati` }
}

/**
 * Ogni consegna arriva al suo minuto (ME-34). Il camion parte in tempo per la prima, e se ne va solo quando è vuoto; ciò che è rimasto a
 * bordo adesso non troverebbe posto da nessuna parte (ME-35).
 */
function* truckGoesOn(state: State): Iterable<Problem> {
  const { now, truck: { doing, since, wake, brought } } = state, next = nextArrival(state), waiting = inOrder(state).filter(isAboard)
  for (const { id, arrives, wake: rings } of state.deliveries) {
    if (rings === null ? arrives > now : arrives !== rings) yield { rule: 'ME-34', says: `la consegna ${id} arriva a ${arrives}, e la sua sveglia è ${rings}` }
  }
  for (const delivery of waiting) if (stow(state, loadsOf(delivery)).moves.length > 0) yield { rule: 'ME-35', says: `la consegna ${delivery.id} aspetta sul camion, ma un posto c'è` }
  const isRight = {
    away: wake === (next === null ? null : next - COMES) && brought.length === 0,
    coming: wake === null && next === since + COMES,
    here: waiting.length > 0 ? wake === null : wake !== null || (next !== null && next <= now + GOES + COMES),
    leaving: wake === since + GOES,
  }[doing]
  if (!isRight || (waiting.length > 0 && doing !== 'here')) {
    yield { rule: 'ME-35', says: `il camion è «${doing}» da ${since}, con la sveglia a ${wake}; la prossima consegna è a ${next}, e ${waiting.length} aspettano a bordo` }
  }
}

/**
 * Ciò che è riservato c'è: i pezzi sono lì, il posto basta, ed è per un prodotto solo (ME-06, ME-07). Quelli da togliere da un ripiano in
 * sala possono essere di meno: finché nessuno li prende si vendono (ME-51).
 */
function* promisesKept(state: State): Iterable<Problem> {
  const reserves = reservesOf(state)
  for (const { place, product, units, room } of reserves.values()) {
    const there = contentsOf(state, place), most = capacityOf(state, place, product), where = `${place.at} ${keyOf(place)}`
    if (!there || (there.product ?? product) !== product) yield { rule: 'ME-06', says: `${where}: è riservato a ${product}, e c'è ${there ? there.product : 'più niente'}` }
    else if (units > there.units && place.at !== 'onShelf') yield { rule: 'ME-06', says: `${where}: ${units} × ${product} sono riservati, e ce ne sono ${there.units}` }
    else if (there.units + room > most) yield { rule: 'ME-07', says: `${where}: ${there.units} × ${product}, più ${room} che arrivano; ce ne stanno ${most}` }
  }
  for (const person of state.people) {
    const trips = tripsOf(state, person).flatMap(({ product, take, put }) => [...take, ...put].map(({ place }) => ({ product, place })))
    for (const { product, place } of [...person.goods.map(({ product, home }) => ({ product, place: home })), ...trips]) {
      const other = place && reserves.get(keyOf(place))?.product
      if (other && other !== product) yield { rule: 'ME-13', says: `${place.at} ${keyOf(place)}: è riservato a ${other} e a ${product}` }
    }
  }
}

/** Gli XP non bastano mai per un altro livello, e i punti non sono più dei premi ricevuti (SV-06, SV-08). */
function* growthAdds({ growth: { xp, level, points } }: State): Iterable<Problem> {
  if (xp < 0 || level < 1 || level > LAST_LEVEL) return yield { rule: 'SV-01', says: `livello ${level}, con ${xp} XP` }
  const needed = xpForNext(level)
  if (needed !== null && xp >= needed) yield { rule: 'SV-08', says: `livello ${level}, con ${xp} XP: per salire ne bastano ${needed}` }
  let received = 0
  for (let up = 2; up <= level; up++) received += pointsFor(up)
  if (points < 0 || points > received) yield { rule: 'SV-06', says: `livello ${level}, con ${points} punti: fin lì se ne ricevono ${received}` }
}

/** Un prezzo cambiato è di un prodotto già costruito, anche se di merce rimasta non ce n'è più (decisione 83); sta fra un centesimo e dieci volte il consigliato, e non è il consigliato (SO-03, SO-04). */
function* pricesHold(state: State): Iterable<Problem> {
  const { prices } = state.money
  for (const [index, { product, price }] of prices.entries()) {
    if (!PRODUCTS.some((one) => one.id === product && isBuilt(one)) || prices.findIndex((one) => one.product === product) !== index) yield { rule: 'SO-05', says: `${product} ha un prezzo di troppo` }
    else if (price < rangeOf(product).min || price > rangeOf(product).max) yield { rule: 'SO-04', says: `${product} costa ${price}` }
    else if (price === tagOf(state, product).advised) yield { rule: 'SO-03', says: `${product}: ${price} è il consigliato, e non si scrive` }
  }
}

/** I due numeri scelti sono di un prodotto già costruito, una volta sola, e fra loro ci sta almeno un collo (ME-68, ME-69). Se i moduli bastano ancora non si guarda: quelli che valgono scendono da soli. */
function* limitsHold({ limits }: State): Iterable<Problem> {
  for (const [index, { product, min, max }] of limits.entries()) {
    if (!PRODUCTS.some((one) => one.id === product && isBuilt(one)) || limits.findIndex((one) => one.product === product) !== index) yield { rule: 'ME-68', says: `${product} ha un minimo e un massimo di troppo` }
    else if (max < 1 || min < 0 || min > Math.max(0, max - getGoods(product).crate)) yield { rule: 'ME-69', says: `${product}: da ${min} a ${max}` }
  }
}

/** Saldo = capitale iniziale + i soldi di tutti i giorni, e ogni movimento è in una casella del Conto (SO-34); ogni riga dice i suoi pezzi, e il conto di un giorno è la somma delle sue (SO-16, SO-29). */
function* moneyAdds({ money }: State): Iterable<Problem> {
  const all = money.days.reduce((sum, day) => sum + moneyOf(day), money.start)
  if (all !== money.balance) yield { rule: 'SO-29', says: `il saldo è ${money.balance}, i movimenti fanno ${all}` }
  for (const day of money.days) {
    const { income, goods, building, transport } = boxesOf(day), boxes = income + goods + building + transport
    if (boxes !== moneyOf(day)) yield { rule: 'SO-34', says: `giorno ${day.day}: il saldo è cambiato di ${moneyOf(day)}, le caselle del Conto fanno ${boxes}` }
  }
  let before: number | null = null
  for (const { day, kind, amount, profit, after, lines } of money.rows) {
    if (before !== null && before + amount !== after) yield { rule: 'SO-29', says: `giorno ${day}, ${kind}: da ${before}, con ${amount}, il saldo non fa ${after}` }
    before = after
    // uno scontrino vale i suoi pezzi; un ordine i suoi pezzi più il trasporto, che è ciò che pesa sull'utile; il resto non ha pezzi (SO-17)
    const worth = total(lines, ({ units, price }) => units * price), paid = kind === 'sale' ? amount : profit - amount
    if (kind === 'sale' || kind === 'goods' ? paid !== worth : profit !== 0 || lines.length > 0) yield { rule: 'SO-17', says: `giorno ${day}, ${kind}: muove ${amount}, pesa ${profit}, e i pezzi valgono ${worth}` }
  }
  // dei giorni più vecchi resta solo il conto (SO-29)
  for (const account of money.days.slice(0 - LEDGER_DAYS - 1)) yield* accountAdds(account, money.rows.filter(({ day }) => day === account.day))
}
/** Le vendite di ogni prodotto fanno gli incassi dei loro giorni, e quelle di oggi i pezzi usciti oggi (SO-77, ME-09). */
function* salesAdd({ money, history: { goods, sales: { days, weeks } } }: State): Iterable<Problem> {
  const spans = [...weeks.map((week, index) => ({ ...week, to: (weeks[index + 1]?.from ?? days[0].day) - 1 })), ...days.map((one) => ({ goods: one.goods, from: one.day, to: one.day }))]
  for (const { from, to, goods: its } of spans) {
    const income = total(its, (one) => one.income), account = total(money.days.filter(({ day }) => day >= from && day <= to), ({ profit }) => profit.income)
    if (income !== account) yield { rule: 'SO-77', says: `dal giorno ${from} al ${to} i prodotti hanno incassato ${income}, e il conto dice ${account}` }
  }
  const sold = new Map(days[days.length - 1].goods.map(({ product, units }) => [product, units]))
  for (const { product, today } of goods) if ((sold.get(product) ?? 0) !== today) yield { rule: 'SO-77', says: `${product}: oggi ne sono usciti ${today}, e fra le vendite ce ne sono ${sold.get(product) ?? 0}` }
}
/** Ogni ora di un giorno finito dice la sua parte del conto di quel giorno: gli scontrini, e quanto si è mosso il saldo voce per voce. */
function* hoursAdd({ money, history: { hours } }: State): Iterable<Problem> {
  for (const { day, hours: its } of hours) {
    const account = money.days.find((one) => one.day === day), kinds = account?.kinds ?? []
    const isSame = kinds.every(({ kind, amount }) => total(its, (one) => total(one.kinds.filter((entry) => entry.kind === kind), (entry) => entry.amount)) === amount)
    if (!account || !isSame || total(its, ({ bought }) => bought) !== account.receipts) yield { rule: 'SO-77', says: `le ore del giorno ${day} non fanno il suo conto: ${JSON.stringify(its)}` }
  }
}
function* accountAdds({ day, kinds, profit, receipts }: DayAccount, rows: readonly LedgerRow[]): Iterable<Problem> {
  const sales = rows.filter(({ kind }) => kind === 'sale'), orders = rows.filter(({ kind }) => kind === 'goods')
  const sums: readonly (readonly [what: string, account: number, ledger: number])[] = [
    ...[...new Set([...kinds, ...rows].map(({ kind }) => kind))].map((kind) =>
      [kind, total(kinds.filter((one) => one.kind === kind), ({ amount }) => amount), total(rows.filter((one) => one.kind === kind), ({ amount }) => amount)] as const),
    ['gli incassi', profit.income, total(sales, ({ amount }) => amount)],
    // quanto erano costati pezzi e buste insieme: le righe non li dividono
    ['merce e buste', profit.goods + profit.bags, total(sales, (row) => row.profit - row.amount)],
    ['il trasporto', profit.transport, total(orders, (row) => row.profit)],
    ['gli scontrini', receipts, sales.length],
  ]
  for (const [what, account, ledger] of sums) if (account !== ledger) yield { rule: 'SO-34', says: `giorno ${day}, ${what}: il conto dice ${account}, le righe ${ledger}` }
}
const total = <Row>(rows: readonly Row[], read: (row: Row) => number): number => rows.reduce((sum, row) => sum + read(row), 0)

/**
 * Chi ha un incarico lo può ancora fare, con dei viaggi che vanno ancora bene: se la pianta o il lavoro sono cambiati, qualcuno doveva dirglielo. E
 * chi porta merce sa dove va ogni pezzo che ha in mano: uno senza il suo viaggio resterebbe lì per sempre (ME-65).
 */
function* tripsGoOn(state: State): Iterable<Problem> {
  for (const task of underway(state)) {
    const { id, who, work } = task, person = findById(state.people, who)
    if (!person) continue
    const { loose } = handsOf(person.goods, tripsOf(state, person))
    if (carryingFor(work) && loose.length > 0) yield { rule: 'ME-65', says: `${work.kind}: ${person.kind} ${who} ha in mano ${loose[0].units} × ${loose[0].product}, e non sa dove portarli` }
    if (!isSettled(state, person)) yield { rule: 'ME-66', says: `${work.kind}: un viaggio di ${person.kind} ${who} non va più bene, e nessuno gliel'ha detto` }
    else {
      const next = nextFor(state, person, task), { gesture, cell } = person
      if (next === null) yield { rule: 'PA-38', says: `${work.kind}: ${person.kind} ${who} non lo può più fare, e l'incarico ${id} è ancora lì` }
      else if (gesture && isHandling(gesture) && !isDoing(person, next)) yield { rule: 'ME-104', says: `${person.kind} ${who} fa «${gesture.kind}» dalla casella ${cell}, e da lì non è quello che gli tocca` }
    }
  }
}

/**
 * Un passo, un gesto e un pacco durano quanto dice il gioco di adesso (PA-37, CO-56, CO-62, CO-64, CL-61, CL-86), e il prossimo cliente arriva
 * quando dice il seme (CL-13, CL-17). *Perché non fra i controlli di una partita che si apre:* chi ha salvato prima di un aggiornamento può
 * averne uno cominciato con i minuti di allora (salvataggi.md, 3).
 */
function* timesRight(state: State): Iterable<Problem> {
  for (const person of state.people) {
    const { id, kind, from, since, wake, gesture } = person, says = (what: string): string => `${kind} ${id} fa ${what} da ${since}, e finisce a ${wake}`
    if (from !== null && wake !== null && wake > since + Math.max(stepTime(person), STEP_ASIDE)) yield { rule: 'PA-37', says: says('un passo') }
    if (!gesture) continue
    const lasts = lastsNow(state, person, gesture)
    if (lasts !== null && wake !== since + lasts) yield { rule: RULE_OF[gesture.kind] ?? 'CO-64', says: `${says(gesture.kind)}: dura ${lasts}` }
  }
  for (const { id, model, wake, built } of state.furniture) {
    const { delivery, building } = waitingFor(model)
    if (wake !== null && wake > state.now + delivery) yield { rule: 'CO-56', says: `${model} ${id} arriva a ${wake}, e adesso è ${state.now}` }
    if (built > 0 && built >= building) yield { rule: 'CO-62', says: `${model} ${id} ha ${built} di montaggio già fatto, e in tutto è ${building}` }
  }
  const { now, shop, visits: { wake } } = state
  // se tocca a qualcuno proprio adesso, può essere già entrato o no; e una sveglia che suona adesso, come in una partita appena convertita, cerca da sé il prossimo
  if (shop.state === 'open' && wake !== now && ![nextVisitor(state, now), nextVisitor(state, now + 1)].includes(wake)) yield { rule: 'CL-13', says: `il prossimo cliente è a ${wake}, e doveva essere a ${nextVisitor(state, now)}` }
}
const RULE_OF: Partial<Record<Gesture['kind'], string>> = { pick: 'CL-61', miss: 'CL-61', browse: 'CL-147', borrow: 'CL-61', giveBack: 'CL-61', scan: 'CL-86', pay: 'CL-86' }
/** Quanto durerebbe se cominciasse adesso; `null` se non lo si può dire, e allora se ne accorge un altro controllo. */
function lastsNow(state: State, person: PersonState, gesture: Gesture): Time | null {
  if (isShopping(gesture)) return gesture.place && !contentsOf(state, gesture.place) ? null : shoppingLasts(state, gesture)
  if (gesture.kind === 'pay') return PAYING
  if (isLending(gesture)) return CUSTOMER_TIMES.lend
  if (isBrowsing(gesture)) return CUSTOMER_TIMES.browse
  if (gesture.kind === 'scan') { const customer = findById(state.people, gesture.customer); return customer ? scanningOf(customer) + PAYING : null }
  const task = taskOf(state, person), next = task && nextFor(state, person, task)
  return next && 'lasts' in next ? next.lasts : null
}

/** Se un pensiero dice ciò che è successo davvero, per quelli che parlano della lista. */
function isTrueOf({ list, taken, swaps }: VisitState, thought: Thought): boolean {
  const went = (product: CatalogId): ArticleState['went'] | undefined => list.find((one) => one.product === product)?.went
  switch (thought.is) {
    case 'goodPrices': return taken.some(({ product }) => product === thought.product)
    case 'tooDear': return went(thought.product) === 'price' || swaps.some(({ product }) => product === thought.product)
    case 'notFound': return went(thought.product) === 'missing' || swaps.some(({ product }) => product === thought.product)
    case 'foundAll': return list.every((one) => one.went === 'taken' || one.went === 'similar')
    default: return true
  }
}
/**
 * Gli orari di una visita sono in fila: arrivato, entrato, pagato, uscito. Chi è in negozio è entrato, e ciò che ha preso non si paga due volte.
 * Un ricordo dice almeno una visita, e non viene dal futuro; delle visite finite resta solo ciò che si conserva (CL-132).
 */
function* visitsAdd(state: State): Iterable<Problem> {
  const { now, people, groups, history } = state, today = dayOf(now), plan = planOf(state)
  const rising = (...times: readonly (Time | null)[]): boolean => times.filter((at) => at !== null).every((at, place, all) => at <= now && (place === 0 || all[place - 1] <= at))
  for (const { id, cell, from, visit } of people) if (visit?.party) {
    const { party: { came, entered, joined, paid, out }, leaving, taken } = visit
    if (!rising(came, entered, joined, paid, out) || (paid !== null && (entered === null || !leaving || taken.length === 0))) yield { rule: 'CL-143', says: `il cliente ${id} è arrivato a ${came}, entrato a ${entered}, in fila a ${joined}, ha pagato a ${paid} ed è uscito a ${out}` }
    if (roomIn(visit) < 0 || (!leaving && visit.list.some(({ went }) => went === 'noRoom') && [...sharesOf(visit).values()].includes(0))) yield { rule: 'CL-65', says: `il cliente ${id} ha ${sumOf(taken)} pezzi, e li porta con «${visit.party.carrier}»` }
    const odd = visit.thoughts.find((one, place, all) => !isTrueOf(visit, one.thought) || !rising(came, ...all.slice(0, place + 1).map(({ at }) => at)) || all.slice(0, place).some(({ thought }) => JSON.stringify(thought) === JSON.stringify(one.thought)))
    if (odd) yield { rule: 'CL-130', says: `il cliente ${id} a ${odd.at} pensa «${odd.thought.is}», e non è così` }
    if (entered === null && from === null && roomUse(plan, cell) !== 'outside') yield { rule: 'CL-143', says: `il cliente ${id} è dentro, e non è mai entrato` }
  }
  for (const { id, came, entered, joined, paid, out, left, taken } of history.visits) {
    if (!rising(came, entered, joined, paid, out, left) || (paid !== null) !== (taken.length > 0) || dayOf(left) < today - VISITS_KEPT) yield { rule: 'CL-132', says: `la visita finita ${id}: ${came}, ${entered}, ${paid}, ${left}, con ${taken.length} articoli` }
  }
  for (const { id, visits, first, last, days, spent, departments, recent } of groups) {
    if (visits < 1 || first > last || last > today || days % 2 !== 1 || days >= 1 << REMEMBERED.days) yield { rule: 'CL-132', says: `il gruppo ${id}: ${visits} visite, dal giorno ${first} al ${last}, ${days.toString(2)}` }
    if ((spent > 0) !== (recent.length > 0) || (spent > 0) !== (departments.length > 0) || recent.length > REMEMBERED.products || new Set(recent).size < recent.length) {
      yield { rule: 'CL-132', says: `il gruppo ${id} ha speso ${spent}, in ${departments.length} reparti, e gli ultimi prodotti sono ${recent.join(', ')}` }
    }
  }
  for (const { id, group } of history.visits) if (!findById(groups, group)) yield { rule: 'CL-132', says: `della visita ${id} c'è la storia, e non il ricordo del gruppo ${group}` }
}

/**
 * Di ogni causa c'è una riga sola al giorno, con almeno un cliente (CL-97), e quanto valeva la sua lista (CL-55). La fotografia non viene dal
 * futuro, dopo sette giorni non c'è più, e dice un prezzo più alto di quanto avrebbe pagato; un cliente ne ha una solo se qualcosa non l'ha
 * preso, ed è di quella causa (CL-99).
 */
function* causesHold(state: State): Iterable<Problem> {
  const { now, money, people } = state, today = money.days.at(-1)?.day ?? 0, wrong = (moment: Moment): boolean => moment.at > now || ('most' in moment && moment.most >= moment.price)
  for (const { day, causes } of money.days) for (const [index, { cause, product, customers, lost, moment }] of causes.entries()) {
    const name = `giorno ${day}, ${cause} di ${product}`
    if (customers < 1 || causes.findIndex((one) => one.cause === cause && one.product === product) !== index) yield { rule: 'CL-97', says: `${name}: è una riga di troppo, con ${customers} clienti` }
    if (lost !== null && lost < customers) yield { rule: 'CL-55', says: `${name}: ${customers} liste valevano ${lost}` }
    if (moment && (wrong(moment) || day < today - LEDGER_DAYS)) yield { rule: 'CL-99', says: `${name}: la fotografia non può essere ${JSON.stringify(moment)}` }
  }
  for (const { id, visit } of people) if (visit?.moment) {
    const { moment } = visit, went = worstOf(state, visit)?.went
    if (wrong(moment) || !went || (went === 'missing') !== ('owner' in moment)) yield { rule: 'CL-99', says: `il cliente ${id} ha una fotografia, ${JSON.stringify(moment)}, e la sua causa è ${went}` }
  }
}

/**
 * Il negozio non resta in chiusura quando è vuoto (PA-67), e non aspetta una cassa che c'è già (PA-64). Aperto fuori dall'orario ci resta
 * solo se lo ha voluto il giocatore (PA-66).
 */
function* shopGoesOn(state: State): Iterable<Problem> {
  const { now, shop } = state, { state: stage, week, since, started, byHand, waiting } = shop, name = `il negozio è «${stage}»`
  if (since > now) yield { rule: 'PA-67', says: `${name} da ${since}, e adesso è ${now}` }
  if (!started && (stage !== 'closed' || byHand || waiting)) yield { rule: 'PA-60', says: `${name}, ma nessuno lo ha mai aperto` }
  if (stage === 'closing' && !isSomeoneInside(state)) yield { rule: 'PA-67', says: `${name}, ma dentro non c'è nessuno` }
  if (waiting && (stage === 'open' || byHand || !isWithin(week, now) || whyNotOpen(state) === null)) yield { rule: 'PA-64', says: `${name}, e aspetta ancora una cassa` }
  if (stage === 'open' && !byHand && !isWithin(week, now)) yield { rule: 'PA-66', says: `${name} a ${now}, fuori dall'orario, e nessuno lo ha aperto a mano` }
}

/** Di uno stesso problema c'è un avviso aperto solo, e nessuno finisce prima di cominciare o nel futuro (SC-125). */
function* noticesClose({ notices, now }: State): Iterable<Problem> {
  const open = new Set<string>()
  for (const notice of notices) {
    const { id, since, until } = notice, name = `l'avviso ${id}, ${subjectOf(notice)}`
    if (since > (until ?? now) || (until ?? now) > now) yield { rule: 'SC-125', says: `${name}: da ${since} a ${until}, e adesso è ${now}` }
    if (!isOpen(notice) || isEvent(notice)) continue
    if (open.has(subjectOf(notice))) yield { rule: 'SC-125', says: `${name}: ce n'è già un altro aperto` }
    open.add(subjectOf(notice))
  }
}

/**
 * L'edificio è chiuso tutto intorno, e ogni bordo ha un pezzo solo (CO-26, CO-30, CO-128). Sono dipinti solo muri e pavimenti che ci sono, e un
 * pezzo largo ha una tinta sola per lato (CO-115). Tutto si scrive in ordine di posto: se no lo stesso negozio avrebbe due impronte.
 */
function* buildingHolds(state: State): Iterable<Problem> {
  const { rooms, pieces, bought, floorTints, wallTints } = state.plan, plan = planOf(state), under = pieces.map(({ edge, piece }) => edgesFrom(edge, getStructure(piece).width ?? 1).map(edgeNumber))
  const walls = under.flat(), indoors = new Set<number>()
  if (new Set(walls).size !== walls.length) yield { rule: 'CO-128', says: 'due pezzi di muro sono sullo stesso bordo' }
  for (const { use, cells } of rooms) if (use !== 'dock') for (const cell of fromRuns(cells)) {
    indoors.add(cell)
    if (FACINGS.some((side) => plan.rooms[cellBeside(cell, side)] !== plan.rooms[cell] && !plan.pieces.has(edgeNumber(edgeOf(cell, side))))) yield { rule: 'CO-26', says: `alla casella ${cell} manca un muro` }
  }
  // rifatte dai muri sono le stesse: nessuna è in due parti, e fra due non c'è un varco (CO-27)
  const again = arrange(plan.structure).structure
  if (again.uses.join() !== plan.structure.uses.join() || again.rooms.some((floor, index) => floor.some((room, cell) => room !== plan.structure.rooms[index][cell]))) yield { rule: 'CO-27', says: 'le stanze non sono quelle che fanno i muri' }
  const paid = bought.flatMap(({ cells }) => fromRuns(cells))
  if (paid.some((cell) => !indoors.has(cell)) || new Set(paid).size !== paid.length || bought.some((one, at) => one.paid <= 0 || (at > 0 && one.paid <= bought[at - 1].paid))) yield { rule: 'CO-35', says: 'le caselle comprate non sono dell’edificio, o non sono in ordine' }
  const tints = new Map(wallTints.map(({ edge, tints }) => [edgeNumber(edge), tints])), sides = (edge: number): string => (tints.get(edge) ?? [null, null]).join()
  if (floorTints.some(({ cell }) => !indoors.has(cell)) || ![...tints.keys()].every((edge) => plan.pieces.has(edge))) yield { rule: 'CO-113', says: 'è dipinto qualcosa che non c’è' }
  if (under.some(([first, ...rest]) => rest.some((edge) => sides(edge) !== sides(first)))) yield { rule: 'CO-115', says: 'un pezzo largo ha due tinte dalla stessa parte' }
  const inOrder = [under.map(([first]) => first), floorTints.map(({ cell }) => cell), wallTints.map(({ edge }) => edgeNumber(edge))].every((list) => list.every((one, at) => at === 0 || one > list[at - 1]))
  if (!inOrder || wallTints.some((wall) => wall.tints[0] === null && wall.tints[1] === null)) yield { rule: 'ricavato', says: 'muri e tinte non sono in ordine di posto' }
}

/** Ciò che è ricavato è uguale a ciò che si ricaverebbe adesso (regole.md, 3). */
function* derivedAgain(state: State): Iterable<Problem> {
  const { plan, wakes, people, furniture } = beside(state)
  if (plan) {
    const fresh = buildPlan(structureOf(state), state.furniture)
    const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (value, index) => value === b[index])
    for (const [name, a, b] of [
      ['stanze', plan.rooms, fresh.rooms], ['dove si sta', plan.stand, fresh.stand], ['bordi', plan.passes, fresh.passes],
      ['uscite dei clienti', plan.exits.customers, fresh.exits.customers], ['uscite della squadra', plan.exits.squad, fresh.exits.squad],
      ['uscite di chi porta merce', plan.exits.carriers, fresh.exits.carriers],
    ] as const) if (!same(a, b)) yield { rule: 'ricavato', says: `la pianta è cambiata senza planChanged: ${name}` }
  }
  if (wakes) {
    const list = (queue: typeof wakes) => queue.pending().map(({ at, order, bell }) => `${bell} ${order} a ${at}`).join(', ')
    if (list(wakes) !== list(gather(state))) yield { rule: 'ricavato', says: `in coda c'è [${list(wakes)}], sulle cose [${list(gather(state))}]` }
  }
  for (const [name, slots, things] of [['persone', people, state.people], ['arredi', furniture, state.furniture]] as const) {
    if (slots.size !== things.length || !things.every(({ id }) => slots.has(id))) yield { rule: 'ricavato', says: `${name}: ${things.length}, con un posto ${slots.size}` }
  }
}

/** Lo stato si scrive, si rilegge e dà la stessa impronta (PA-94). */
function* savesAgain(state: State): Iterable<Problem> {
  try {
    const before = fingerprint(state), after = fingerprint(reread(JSON.parse(JSON.stringify(pack(state)))))
    if (before !== after) yield { rule: 'PA-94', says: `l'impronta era ${before}, rileggendo è ${after}` }
  } catch (error) {
    if (!(error instanceof CannotOpen)) throw error
    yield { rule: 'PA-94', says: error.message }
  }
}

const CHECKS: readonly Check[] = [
  ...POSSIBLE, goodsAdd, truckGoesOn, promisesKept, growthAdds, pricesHold, limitsHold, moneyAdds, salesAdd, hoursAdd, causesHold, visitsAdd, tripsGoOn, timesRight, shopGoesOn, noticesClose, buildingHolds, derivedAgain, savesAgain,
]
