// Chi guarda il negozio con un orologio in mano: fa passare la partita un istante alla volta e, di ogni cliente, dice se ciò che ha appena
// fatto è ciò che i capitoli 3, 4 e 5 dicono che doveva fare. I conti sono quelli del quaderno, mai quelli del gioco: di `src/rules` si usa
// solo il tempo che passa, e lo stato si legge e basta.
import assert from 'node:assert/strict'
import { advance, type State } from '../../src/rules'
import type { FurnitureState, PersonState } from '../../src/rules/state'
import { wakesOf } from '../../src/rules/time/wakes'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { Reply } from '../../src/shared/reasons'
import { BAGS, CHECKOUT, MODELS, PRODUCTS, beside, indoors, letter, passes, type Cell, type Spot } from './by-hand'
import { Roads } from './by-hand-roads'
import { DAY, MIN, SOLD, TEMPTING, alike, buysOnImpulse, familyOf, hopesOf, isVisitor, leavesAll, levelWith, looksLike, manyOf, newTally, pays, purseOf, putOff, stepOf, takesSimilar, wantsOf, type Hope, type Tally } from './by-hand-visitors'
import { clock, inLot } from './shop'

/** L'ultima riga del lotto, quella lungo la strada (CO-51). */
const CURB = 18, STREET: readonly Cell[] = Array.from({ length: 24 }, (_, i) => [i + 1, CURB] as const)
const DOORS: readonly Cell[] = [[11, 12], [12, 12]], INSIDE: readonly Cell[] = [[11, 11], [12, 11]]
const same = ([a, b]: Cell, [c, d]: Cell): boolean => a === c && b === d
const seenAs = (value: unknown): string => JSON.stringify(value)

type Copy = Pick<State, 'now' | 'people' | 'furniture' | 'lines' | 'tasks'> & { readonly shop: State['shop']['state']; readonly balance: number; readonly rows: number }
type Went = NonNullable<PersonState['visit']>['list'][number]['went']
interface Shelf { readonly furniture: Id; readonly shelf: number }

export class CrowdWatcher {
  /** Che cosa si è visto, e quante volte: una prova che non ha visto niente non vale niente. */
  readonly seen = new Map<string, number>()
  private old: Copy
  /** L'istante, o i due istanti, che si stanno guardando: da qui a `state.now`. */
  private from: number
  private roads: Roads
  private readonly families = new Set<CatalogId>()
  private late: Hope[] = []
  private inside: ReadonlySet<number> = new Set()
  private photo: { readonly asked: ReadonlySet<CatalogId>; readonly shown: ReadonlySet<CatalogId> } | null = null
  /** Da quando il negozio non è più aperto (CL-17). */
  private closedSince: number
  /** Il conto di oggi (SO-34), un cliente alla volta. */
  tally: Tally = newTally()
  private earned = 0
  /** I gruppi che hanno già comprato qualcosa (SV-03). */
  private readonly buyers = new Set<number>()
  private readonly start: { readonly xp: number }
  /** Un comando ha appena cambiato qualcosa: chi era a metà di un gesto ci può ripensare. */
  private shaken = false
  private readonly hopes = new Map<string, readonly Hope[]>()
  /** In quanti giorni finiti il negozio ha aperto (CL-40, CL-146). */
  private openDays = 0
  /** Di ogni gruppo già uscito, in che giorno era venuto l'ultima volta e quante visite ha fatto; e chi, di quelli che ci sono, è già entrato (CL-132, CL-134). */
  private readonly known = new Map<number, { last: number; visits: number }>()
  private readonly entered = new Set<Id>()
  /** CL-145: le liste di chi oggi è uscito senza trovare niente di ciò che cercava. */
  private nothing: { day: number; readonly lists: (readonly CatalogId[])[] } = { day: 0, lists: [] }
  /** L'orario del quaderno (PA-60…66): se vale già, se è aperto, se lo ha deciso il giocatore, se una fascia aspetta una cassa pronta. */
  private readonly hours: { week: State['shop']['week']; started: boolean; open: boolean; byHand: boolean; waiting: boolean }

  /** Si comincia da un negozio senza clienti, appena nato o appena preparato, prima del primo scontrino. */
  constructor(readonly state: State, private readonly about = '') {
    assert.equal(state.people.filter(({ kind }) => kind === 'customer').length, 0)
    this.start = { xp: state.growth.xp }
    this.from = state.now
    this.closedSince = state.shop.since
    this.hours = { week: structuredClone(state.shop.week), started: state.shop.started, open: state.shop.state === 'open', byHand: state.shop.byHand, waiting: state.shop.waiting }
    this.roads = this.map()
    this.old = this.copy()
    this.openFamilies()
  }

  // ---------------------------------------------------------------- il tempo

  /** Fa passare il tempo, fermandosi a ogni sveglia. */
  pass(minutes: number): void {
    const { state } = this, end = state.now + Math.round(minutes * MIN)
    while (state.now < end) {
      const wake = wakesOf(state).pending()[0]?.at ?? end
      this.from = Math.max(wake, this.old.now)
      advance(state, Math.min(end, Math.max(state.now + 1, wake)))
      if (this.from > state.now) this.from = state.now
      this.look()
    }
  }
  /** Dopo un comando del giocatore, riuscito o no. */
  did(command: Command, reply: Reply): void {
    if (!reply.ok) return
    const { hours, state } = this
    this.shaken = true
    this.roads = this.map()
    this.from = state.now
    if (command.do === 'shop.open') Object.assign(hours, { started: true, open: true, byHand: true, waiting: false })
    if (command.do === 'shop.close') Object.assign(hours, { open: false, byHand: true })
    if (command.do === 'shop.hours') {
      // PA-66: vale subito, ma non annulla ciò che si è deciso a mano; e a sorpresa non apre
      hours.week = structuredClone(command.week) as State['shop']['week']
      const isTime = this.isOpenTime(state.now)
      if (hours.open && !hours.byHand && !isTime) hours.open = false
      hours.waiting &&= isTime
    }
    this.look()
    this.shaken = true
  }

  // ---------------------------------------------------------------- un istante

  private look(): void {
    const { state, old } = this
    if (state.furniture.some(({ place, state: stage }, i) => old.furniture[i]?.state !== stage || old.furniture[i].place.col !== place.col) || state.furniture.length !== old.furniture.length) {
      this.roads = this.map()
      this.shaken = true
    }
    this.openFamilies()
    this.midnight()
    this.clockwork()
    this.shop()
    this.arrivals()
    for (const person of state.people) if (person.kind === 'customer') this.customer(person, old.people.find(({ id }) => id === person.id))
    for (const gone of old.people) if (!state.people.some(({ id }) => id === gone.id)) this.gone(gone)
    this.together()
    this.tills()
    this.account()
    if (state.now > old.now) this.shaken = false
    this.old = this.copy()
  }
  private isNow(at: number | null): boolean { return at !== null && at >= this.from && at <= this.state.now }
  private count(what: string): void { this.seen.set(what, (this.seen.get(what) ?? 0) + 1) }
  private wrong(what: string, ...more: readonly unknown[]): never { assert.fail(`${this.about} ${clock(this.from)} (${this.from}): ${what} ${more.map(seenAs).join(' ')}`) }
  private right(ok: boolean, what: string, ...more: readonly unknown[]): void { if (!ok) this.wrong(what, ...more) }

  /** A mezzanotte: un conto nuovo, una fotografia nuova, e chi è ancora nel lotto oggi non si sorteggia (CL-13, CL-39). */
  private midnight(): void {
    const { state, old } = this
    if (Math.floor(state.now / DAY) === Math.floor(old.now / DAY)) return
    this.tally = newTally()
    if (this.photo) this.openDays++
    this.inside = new Set(state.people.flatMap(({ visit, since, from, cell }) => (visit && !(this.isNow(since) && from !== null && same(inLot(from), inLot(cell))) ? [visit.group] : [])))
    this.photo = old.shop === 'open' ? this.picture() : null
    this.count('mezzanotte')
    if (old.shop === 'open') this.count('mezzanotte aperto')
  }

  /** Se a quell'ora una fascia è cominciata e non è finita. Le ore sono in minuti dalle 00:00; la settimana comincia di lunedì. */
  private isOpenTime(at: number): boolean {
    const day = Math.floor(at / DAY), minute = (at - day * DAY) / MIN
    return this.hours.week[((day % 7) + 7) % 7].some(({ from, to }) => minute >= from && minute < to)
  }
  /** PA-60…64, PA-127: a ogni ora e mezz'ora può cominciare o finire una fascia; chi aspetta una cassa con le buste apre appena c'è. */
  private clockwork(): void {
    const { state, old, hours } = this, half = 30 * MIN
    for (let at = (Math.floor(old.now / half) + 1) * half; at <= state.now; at += half) {
      const is = this.isOpenTime(at), was = this.isOpenTime(at - 1)
      if (was && !is) { if (hours.open) hours.byHand = false; Object.assign(hours, { open: false, waiting: false }) }
      if (is && !was && hours.started && !hours.open) Object.assign(hours, { waiting: true, byHand: false })
    }
    const canOpen = state.furniture.some(({ model, state: stage, shelves }) => model === CHECKOUT && stage === 'ready' && shelves[0].units > 0)
    if (hours.waiting && canOpen) Object.assign(hours, { open: true, waiting: false, byHand: false })
    this.right(hours.open === (state.shop.state === 'open'), hours.open ? 'dovrebbe essere aperto' : 'dovrebbe essere chiuso, o in chiusura', state.shop, hours)
  }

  /** CL-17, PA-67…70: che cosa cambia quando si apre e quando si chiude. */
  private shop(): void {
    const { state, old } = this, now = state.shop.state, inShop = this.customers().some((person) => letter(inLot(person.cell)) === 'S')
    if (old.shop !== 'open' && now === 'open') {
      const today = Math.floor(state.now / DAY) + 1, opening = this.from, since = Math.max(opening - 30 * MIN, this.closedSince)
      this.photo ??= this.picture()
      const missed = [today - 1, today].filter((day) => day > 0).flatMap((day) => this.hoped(day)).filter(({ group, day, at }) => at >= since && at < opening && !(day === today && this.inside.has(group)))
      this.late = [...this.late.filter(({ at }) => at >= opening), ...missed.map((hope) => putOff(state.seed, hope, opening))]
      this.count('apre')
      if (old.shop === 'closing') this.count('riapre a metà')
    }
    if (old.shop === 'open' && now !== 'open') { this.closedSince = this.from; this.closing() }
    if (now === 'closing') this.right(inShop, 'è in chiusura, ma dentro non c’è nessuno')
    if (now === 'closed') this.right(!inShop, 'è chiuso, ma dentro c’è ancora qualcuno')
  }
  /** PA-69 e PA-70: chi ha già qualcosa va a pagare, gli altri se ne vanno. Chi era dentro senza niente si conta a parte (CL-134). */
  private closing(): void {
    for (const person of this.customers()) {
      const before = this.old.people.find(({ id }) => id === person.id), visit = person.visit!
      if (!before || before.visit!.leaving || this.lineOf(before, this.old)) continue
      // chi in quello stesso istante aveva appena finito l'elenco se ne stava già andando per conto suo
      if ((this.givesUp(visit) || visit.list.every(({ went }) => went !== null)) && seenAs(before.visit!.list) !== seenAs(visit.list)) continue
      const was = person.from !== null && this.isNow(person.since) ? person.from : person.cell
      if (person.goods.length > 0) { this.right(this.lineOf(person) !== undefined, 'si chiude, ha già qualcosa e non va a pagare', person); this.count('va a pagare: si chiude') }
      else {
        this.right(visit.leaving, 'si chiude, non ha niente e non se ne va', person)
        if (letter(inLot(was)) === 'S') { this.tally.closing++; this.count('mandato via') } else this.count('era ancora fuori')
      }
    }
    this.count('chiude')
  }

  /** CL-02, CL-05, CL-13, CL-16, CL-17, CL-18, CL-39, CL-40, CL-49, AS-82: arriva chi doveva, con la sua lista, il suo aspetto e i suoi soldi, e nessun altro. */
  private arrivals(): void {
    const { state, old } = this, born = this.customers().filter(({ id }) => !old.people.some((one) => one.id === id)), changes = old.shop !== state.shop.state
    const mine: Hope[] = []
    if (old.shop === 'open' || state.shop.state === 'open') {
      const today = Math.floor(this.from / DAY) + 1
      mine.push(...this.hoped(today).filter(({ group, at }) => this.isNow(at) && !this.inside.has(group)), ...this.late.filter(({ at }) => this.isNow(at)))
      this.late = this.late.filter(({ at }) => !this.isNow(at) || at > this.from && at > this.old.now)
    }
    for (const hope of mine) {
      if (!this.photo || this.photo.asked.size === 0) this.photo = this.picture()
      // chi non è ancora uscito non torna (CL-02)
      if (old.people.some(({ id, visit }) => visit?.group === hope.group && state.people.some((one) => one.id === id))) { this.count('resta a casa: è già nel lotto'); continue }
      const last = this.known.get(hope.group)?.last ?? -Infinity, when = { isNew: this.openDays < 7, knows: last >= today(this.from) - 28 }
      const list = wantsOf(state.seed, hope, this.photo.asked, this.photo.shown, when), person = born.find(({ visit }) => visit!.group === hope.group && visit!.day === hope.day)
      if (list.length === 0) {
        this.right(!person, 'non gli serviva niente, e viene lo stesso', hope, list)
        this.count('resta a casa: niente gli serve')
        continue
      }
      // nello stesso istante in cui si apre o si chiude vale quello che è successo prima
      if (!person && changes) continue
      if (!person) return this.wrong('doveva arrivare, e non c’è', hope, list)
      this.right(seenAs(person.visit!.list.map(({ product, units, matters }) => ({ product, units, matters }))) === seenAs(list), 'ha un’altra lista', person.visit!.list, list)
      this.right(person.look === looksLike(state.seed, hope.group), 'ha un altro aspetto', person.look, hope)
      const party = person.visit!.party, is = { people: manyOf(state.seed, hope), travel: 'foot', budget: purseOf(state.seed, hope, list), carrier: 'hand' }
      this.right(party !== null && seenAs({ people: party.people, travel: party.travel, budget: party.budget, carrier: party.carrier }) === seenAs(is) && this.isNow(party.came), 'sono in un altro numero, o con altri soldi', party, is)
      const at = inLot(person.from ?? person.cell), least = Math.min(...DOORS.map((door) => this.roads.steps(door, STREET, 'customer')))
      this.right(at[1] === CURB && Math.min(...DOORS.map((door) => this.roads.steps(door, [at], 'customer'))) === least, 'non compare dove un ingresso è più vicino', at)
      this.count(hope.day === today(this.from) && this.hoped(hope.day).some(({ at }) => this.isNow(at)) ? 'arriva' : 'arriva, rimandato')
    }
    for (const person of born) this.right(mine.some(({ group, day }) => person.visit!.group === group && person.visit!.day === day), 'è arrivato, e non doveva', person.visit)
  }

  // ---------------------------------------------------------------- un cliente

  private customer(person: PersonState, before: PersonState | undefined): void {
    const visit = person.visit!, line = this.lineOf(person), at = inLot(person.cell)
    if (letter(at) === 'S') this.entered.add(person.id)
    this.right(letter(at) !== '' && 'S.=vp'.includes(letter(at)) && !this.isFull(at), 'sta dove non si può', at)
    if (before && person.cell !== before.cell && this.isShut(inLot(before.cell))) this.pushed(person, before)
    else if (person.from !== null && this.isNow(person.since) && (before?.from !== person.from || before.since !== person.since)) this.step(person, before)
    if (before) this.ended(person, before)
    if (person.gesture && this.isNow(person.since) && seenAs(person.gesture) !== seenAs(before?.gesture ?? null)) this.began(person)
    // CL-67, CL-68: qui non ci sono né cestini né carrelli, e in mano ci stanno quattro pezzi. Ciò che non ci sta non lo cerca
    for (const [place, { product, went }] of visit.list.entries()) if (went === 'noRoom' && before?.visit!.list[place]?.went !== 'noRoom') {
      this.right(visit.aim?.product !== product && this.fitting(before?.visit ?? visit, product) === 0, 'in mano ci stava, e non lo cerca', product, visit.list)
      this.count('non ci sta')
    }
    const isExtra = visit.aim !== null && visit.aim.product === visit.impulse
    if (visit.aim) this.right((visit.swap === null && !isExtra ? this.fitting(visit, visit.aim.product) : this.spare(visit)) > 0, 'cerca ciò che non gli sta in mano', visit.aim, visit.list)
    // CL-58 e CL-59: il ripiano a cui va
    if (visit.aim && seenAs(visit.aim) !== seenAs(before?.visit?.aim ?? null)) this.chose(person)
    if (visit.leaving) this.right(visit.aim === null && !line, 'se ne va, e cerca ancora qualcosa', visit)
    else if (visit.swap === null && !isExtra && visit.list.every(({ went }) => went !== null)) this.right(line !== undefined || visit.taken.length === 0 && person.wake !== null, 'ha finito l’elenco e non va da nessuna parte', visit)
    // CL-53: chi non transige, senza un essenziale e senza un simile, lascia tutto
    if (this.givesUp(visit)) this.right(visit.aim === null && (visit.leaving || line !== undefined), 'gli manca un essenziale, non transige, e continua la spesa', visit)
    // nessuno resta fermo per sempre: solo chi è in fila al suo posto, o chi sta pagando, può non avere una sveglia
    if (person.wake === null) this.right(line !== undefined && line.people.some(({ who }) => who === person.id), 'è fermo, e niente lo farà ripartire', person)
    const carried = person.goods.reduce((sum, { units }) => sum + units, 0), paid = visit.leaving
    this.right(carried === (paid ? 0 : visit.taken.reduce((sum, { units }) => sum + units, 0)), 'ha con sé un’altra merce', person.goods, visit.taken)
  }

  /** CL-65, CL-67: di un articolo che deve ancora cercare, quanti pezzi gli stanno in mano: prima gli essenziali, poi gli altri, nell'ordine della lista. */
  private fitting({ list, taken }: NonNullable<PersonState['visit']>, product: CatalogId): number {
    const left = list.filter((one) => one.went === null || one.product === product), turn = [...left.filter(({ matters }) => matters === 'essential'), ...left.filter(({ matters }) => matters !== 'essential')]
    const place = turn.findIndex((one) => one.product === product), before = [...turn.slice(0, place), ...taken].reduce((sum, { units }) => sum + units, 0)
    return Math.max(0, Math.min(turn[place].units, 4 - before))
  }
  /** CL-69: i posti che avanzano, tolto ciò che ha ancora in lista. */
  private spare(visit: NonNullable<PersonState['visit']>): number {
    const units = (some: readonly { readonly units: number }[]): number => some.reduce((sum, one) => sum + one.units, 0)
    return Math.max(0, 4 - units(visit.taken) - units(visit.list.filter(({ went }) => went === null)))
  }
  private givesUp({ group, list, swap }: NonNullable<PersonState['visit']>): boolean {
    return swap === null && leavesAll(this.state.seed, group) && list.some(({ matters, went }) => matters === 'essential' && (went === 'missing' || went === 'price'))
  }
  /** CL-147: se di ciò che ha in lista in sala non c'è un ripiano per niente, e in mano ha al massimo ciò che ha preso d'impulso. */
  private isLost({ list, taken, impulse }: NonNullable<PersonState['visit']>, when: State | Copy = this.state): boolean {
    return taken.every(({ product }) => product === impulse) && list.every(({ product, went }) => went === 'noRoom' || (went === null && this.shelvesOf(product, when).length === 0))
  }
  /** CL-147: i ripiani che può guardare adesso: i più vicini, prima di un altro arredo. */
  private nextToSee(visit: NonNullable<PersonState['visit']>, from: Cell, when: State | Copy): readonly Shelf[] {
    const seen = visit.browse?.seen ?? [], all = Object.keys(SOLD).sort().flatMap((product) => this.shelvesOf(product, when)).filter(({ furniture, shelf }) => !seen.some((one) => one.furniture === furniture && one.shelf === shelf))
    const fresh = all.filter(({ furniture }) => !seen.some((one) => one.furniture === furniture)), best = (fresh.length > 0 ? fresh : all).map((one) => ({ ...one, steps: this.roads.steps(from, this.placesOf(one), 'customer') }))
    return best.filter(({ steps }) => steps === Math.min(...best.map((one) => one.steps)))
  }
  /** CL-52: i prodotti che prenderebbe al posto di quello che cercava: non uno che è già nella sua lista, o che ha già preso. */
  private instead({ list, swaps, impulse }: NonNullable<PersonState['visit']>, product: CatalogId): readonly CatalogId[] {
    return alike(product).filter((one) => one !== impulse && !list.some((article) => article.product === one) && !swaps.some((swap) => swap.instead === one))
  }
  /** CO-50, CO-124: chi ha un arredo addosso, o da lì non può più uscire, va nella casella libera più vicina, in righe più colonne; a parità la più a nord, poi la più a ovest. */
  private isShut(at: Cell): boolean { return this.isFull(at) || !Number.isFinite(this.roads.steps(at, DOORS, 'customer')) }
  private pushed(person: PersonState, before: PersonState): void {
    const was = inLot(before.cell), to = inLot(person.cell), far = ([col, row]: Cell): number => Math.abs(col - was[0]) + Math.abs(row - was[1]), free: Cell[] = []
    for (let row = 1; row <= 20; row++) for (let col = 1; col <= 24; col++) {
      const at: Cell = [col, row]
      if ('S.=vp'.includes(letter(at) || '?') && indoors(at) === indoors(was) && !this.isShut(at)) free.push(at)
    }
    const [nearest] = free.sort((a, b) => far(a) - far(b) || a[1] - b[1] || a[0] - b[0])
    // chi ha una sveglia proprio adesso può avere già fatto un altro passo da lì
    this.right(same(nearest, to) || (person.from !== null && same(nearest, inLot(person.from))), 'è stato spostato in un’altra casella', { was, to, nearest })
    this.count('spostato da un arredo')
  }

  /** PA-115, PA-116, CL-05, CL-61: una casella ogni 0,4 minuti, diviso il suo passo, sulla strada più corta verso la meta giusta. */
  private step(person: PersonState, before: PersonState | undefined): void {
    const from = inLot(person.from!), to = inLot(person.cell), visit = person.visit!, line = this.lineOf(person)
    if (person.goal === null) return this.wrong('fa un passo senza una meta', person)
    const goal = inLot(person.goal), side = ([0, 1, 2, 3] as const).find((one) => same(beside(from, one), to))
    this.right(side !== undefined && passes(from, to, 'customer'), 'fa un passo che non si può', from, to)
    this.right(person.wake === person.since + stepOf(visit.group) && person.facing === side, 'un passo dura quanto dice il suo profilo, e si guarda avanti', person, stepOf(visit.group))
    const ways = [before?.heading ?? null, null].map((heading) => this.roads.route(from, [goal], 'customer', heading)?.[0])
    this.right(ways.includes(side), 'non prende la strada giusta', { from, to, goal, ways })
    if (visit.leaving) {
      this.right(goal[1] === CURB && this.roads.steps(from, [goal], 'customer') === this.roads.steps(from, STREET, 'customer'), 'non esce per la strada più corta', from, goal)
      return
    }
    if (line) return
    if (visit.aim) {
      const places = this.placesOf(visit.aim)
      this.right(places.some((one) => same(one, goal)), 'non va davanti al suo ripiano', { from, goal, places })
      this.right(this.roads.steps(from, [goal], 'customer') === this.roads.steps(from, places, 'customer'), 'non va al posto più vicino', { from, goal, places })
    } else if (visit.browse) {
      const next = [this.state, this.old].flatMap((when) => this.nextToSee(visit, from, when))
      this.right(next.some((one) => this.placesOf(one).some((place) => same(place, goal))), 'non va a guardare il ripiano più vicino', { from, goal, next })
    } else this.right(goal[1] === 11 && !indoors(from), 'non sa dove andare, e cammina', person)
    this.count('passo')
  }

  /** CL-58, CL-59: l'articolo più vicino fra quelli che gli mancano, sul ripiano più vicino che ne ha; se sono tutti vuoti, il più vicino. */
  private chose(person: PersonState): void {
    const visit = person.visit!, aim = visit.aim!, from = inLot(person.from !== null && this.isNow(person.since) ? person.from : person.cell)
    if (aim.product === visit.impulse) return this.tempted(visit, aim, from)
    const tries = [this.state, this.old].map((when) => {
      // CL-52: se cerca un simile, il più vicino fra quelli che ce l'hanno
      if (visit.swap !== null) {
        const offers = this.instead(visit, visit.swap).flatMap((product) => this.shelvesOf(product, when).filter((one) => this.leftFor(one, product, person, when) > 0).map((one) => ({ ...one, product, steps: this.roads.steps(from, this.placesOf(one), 'customer') })))
        return offers.filter(({ steps }) => steps === Math.min(...offers.map((one) => one.steps)))
      }
      const best = visit.list.filter(({ went, product }) => went === null || product === aim.product).flatMap(({ product }) => {
        const shelves = this.shelvesOf(product, when), full = shelves.filter((one) => this.leftFor(one, product, person, when) > 0)
        const each = (full.length > 0 ? full : shelves).map((one) => ({ ...one, product, steps: this.roads.steps(from, this.placesOf(one), 'customer') })).sort((a, b) => a.steps - b.steps)
        return each.filter(({ steps }) => steps === each[0].steps)
      })
      const least = Math.min(...best.map(({ steps }) => steps))
      return best.filter(({ steps }) => steps === least)
    })
    this.right(tries.some((best) => best.some(({ furniture, shelf, product }) => furniture === aim.furniture && shelf === aim.shelf && product === aim.product)), 'non va al ripiano più vicino', aim, tries)
    this.count('sceglie un ripiano')
  }

  /** CL-56, CL-57: non era in lista e non l'ha già, ci sta, gli piace a quel prezzo e glielo permettono i soldi; e ci passa vicino, o ci sarà vicino in fila. */
  private tempted(visit: NonNullable<PersonState['visit']>, aim: Shelf & { readonly product: CatalogId }, from: Cell): void {
    const { product } = aim, places = this.placesOf(aim), far = (at: Cell): number => this.roads.steps(at, places, 'customer'), whose = { group: visit.group, day: visit.day }
    this.right(TEMPTING.has(product) && ![...visit.list, ...visit.taken].some((one) => one.product === product), 'non si compra d’impulso, o ce l’ha già', product, visit)
    // una fila è lunga una casella a testa: da lì al ripiano ce ne sono due, e dalla cassa al massimo quelle della fila in più
    const isByTheLine = this.state.furniture.some((till) => till.model === CHECKOUT && till.state === 'ready'
      && far(this.frontOf(till)) <= 3 + Math.max(...[this.state, this.old].map(({ lines }) => lines.filter(({ checkout }) => checkout === till.id).reduce((sum, { people, coming }) => sum + people.length + coming.length, 0))))
    const isTwice = isByTheLine || (isVisitor(visit.group) && INSIDE.some((door) => far(door) <= 6)), isDone = visit.list.every(({ went }) => went !== null)
    this.right(far(from) <= 2 || (isDone && isByTheLine), 'lo prende d’impulso, e non ci passa vicino', from, aim)
    this.right(buysOnImpulse(this.state.seed, visit.group, isTwice), 'non è uno che compra d’impulso', visit, isTwice)
    this.right(this.spare(visit) >= 1 && pays(this.state.seed, whose, { product, matters: 'optional' }), 'd’impulso prende ciò che non gli sta in mano, o che non pagherebbe', visit)
    this.count(far(from) <= 2 ? 'tentato, di passaggio' : 'tentato, accanto alla fila')
  }

  /** CL-12, CL-51, CL-59, CL-60, CL-61, CL-149: che cosa comincia a fare, quanti ne prende, e quanto dura. */
  private began(person: PersonState): void {
    const gesture = person.gesture!, visit = person.visit!, at = inLot(person.cell), lasts = person.wake! - person.since, whose = { group: visit.group, day: visit.day }
    if (gesture.kind === 'pick' || (gesture.kind === 'miss' && gesture.place)) {
      const { furniture, shelf } = gesture.place!, piece = this.pieceOf(furniture), lefts = [this.state, this.old].map((when) => this.leftFor({ furniture, shelf }, gesture.product, person, when))
      const isExtra = visit.impulse === gesture.product, sought = isExtra ? { product: gesture.product, units: 1, matters: 'optional', went: null } as const : visit.list.find(({ product }) => product === (visit.swap ?? gesture.product))!
      const wants = isExtra ? Math.min(1, this.spare(visit)) : visit.swap === null ? this.fitting(visit, gesture.product) : Math.min(sought.units, this.spare(visit))
      const price = SOLD[gesture.product][0], isHappy = pays(this.state.seed, whose, sought, gesture.product)
      // CL-50: gli altri essenziali che gli mancano se li tiene da parte
      const kept = visit.list.filter(({ product, matters, went }) => matters === 'essential' && went === null && product !== sought.product).reduce((sum, { product }) => sum + this.fitting(visit, product) * SOLD[product][0], 0)
      const money = visit.party!.budget - kept - visit.taken.reduce((sum, { units, price: paid }) => sum + units * paid, 0)
      this.right(this.placesOf({ furniture, shelf }).some((one) => same(one, at)), 'non è davanti al ripiano', at, gesture)
      this.right(visit.swap === null ? sought.went === null : this.instead(visit, visit.swap).includes(gesture.product), 'non lo stava cercando', gesture, visit.list)
      if (gesture.kind === 'pick') {
        this.right(gesture.units >= 1 && lefts.some((left) => gesture.units === Math.min(wants, left)), 'non ne prende quanti ne vuole, o quanti ce ne sono', gesture, wants, lefts)
        this.right(isHappy && gesture.price === price && gesture.units * price <= money, 'lo prende, ma per lui è troppo caro o il prezzo è un altro', gesture, money)
        if (visit.swap !== null) this.count('prende un simile')
        if (isExtra) this.count('prende d’impulso')
        this.right(lasts === ((MODELS[piece.model].doors ? 3 : 1.5) + 0.25 * (gesture.units - 1)) * MIN, 'prende in un altro tempo', lasts, piece.model, gesture.units)
        if (gesture.units > 1) this.count('ne prende più d’uno')
        if (wants > gesture.units) this.count('ne voleva di più, e non bastano')
      } else {
        // ai prezzi consigliati i soldi bastano sempre per la lista, ma non per un simile più caro
        const wanted: Went = !isHappy ? 'without' : Math.min(wants, Math.max(...lefts)) * price > money ? 'price' : 'missing', empty = Math.min(...lefts) < 1
        this.right(gesture.went === 'missing' ? empty : gesture.went === wanted, 'si accorge di un’altra cosa', gesture, wanted, lefts)
        this.right(lasts === MIN, 'accorgersene dura un minuto', lasts)
      }
      this.count(gesture.kind === 'pick' ? 'prende' : gesture.went === 'missing' ? 'manca, davanti' : 'ne fa a meno')
    } else if (gesture.kind === 'browse') {
      const { furniture, shelf } = gesture, next = [this.state, this.old].flatMap((when) => this.nextToSee(visit, at, when))
      this.right(indoors(at) && lasts === MIN && (this.isLost(visit) || this.isLost(visit, this.old)) && visit.browse!.seen.length < 3, 'guarda un ripiano, e non dovrebbe', gesture, visit)
      this.right(next.some((one) => one.furniture === furniture && one.shelf === shelf && this.placesOf(one).some((place) => same(place, at))), 'guarda un altro ripiano', gesture, next)
      this.count('guarda in giro')
    } else if (gesture.kind === 'miss') {
      this.right(!this.isLost(visit) || !this.isLost(visit, this.old), 'non c’è niente di ciò che cercava, e non fa il giro', visit)
      const others = visit.list.filter(({ product, went }) => product !== gesture.product && went === null && this.shelvesOf(product).length > 0)
      this.right(gesture.went === 'missing' && this.shelvesOf(gesture.product).length === 0 && others.length === 0 && indoors(at) && lasts === MIN, 'senza un ripiano: lo cerca per ultimo, dentro, e in un minuto', gesture, visit.list, at)
      this.count('manca, senza ripiano')
    }
  }

  /** ME-05, CL-62, CL-64, CL-97: che cosa cambia quando ha finito un gesto, o la lista. */
  private ended(person: PersonState, before: PersonState): void {
    const visit = person.visit!, was = before.visit!, { gesture } = before, isOver = this.isNow(before.wake)
    if (gesture && gesture.kind !== 'pay' && person.gesture !== null && seenAs(gesture) === seenAs(person.gesture)) return
    if (gesture?.kind === 'pick' && isOver) {
      this.right(visit.taken.length === was.taken.length + 1 && seenAs(visit.taken.at(-1)) === seenAs({ product: gesture.product, units: gesture.units, price: SOLD[gesture.product][0] }), 'finito di prendere, non ce l’ha', visit)
      const sought = was.swap ?? gesture.product
      if (was.impulse === gesture.product) this.right(visit.impulse === gesture.product && seenAs(visit.list.map(({ product }) => product)) === seenAs(was.list.map(({ product }) => product)), 'l’ha preso d’impulso, e non è in più', visit)
      else this.right(visit.list.find(({ product }) => product === sought)!.went === (was.swap === null ? 'taken' : 'similar') && visit.swap === null, 'l’ha preso, e lo cerca ancora', visit.list)
      if (was.swap !== null) this.right(seenAs(visit.swaps.at(-1)) === seenAs({ product: sought, instead: gesture.product }), 'non si sa al posto di che cosa l’ha preso', visit.swaps)
    } else this.right(visit.taken.length === was.taken.length, 'ha preso qualcosa da solo', visit.taken, was.taken)
    if (gesture?.kind === 'miss' && isOver) {
      // CL-52: un simile si prova una volta sola; se manca o costa troppo un articolo, chi è disposto lo cerca, se ce n'è uno esposto e ci sta
      if (was.swap !== null) this.right(visit.swap === null, 'ci riprova', visit)
      else if (was.impulse !== gesture.product) {
        this.right(visit.list.find(({ product }) => product === gesture.product)!.went === gesture.went, 'non se ne ricorda', visit.list)
        const isShown = (when: State | Copy): boolean => this.instead(visit, gesture.product).some((product) => this.shelvesOf(product, when).some((one) => this.leftFor(one, product, person, when) > 0))
        const should = gesture.went !== 'without' && takesSimilar(this.state.seed, visit.group) && this.spare(visit) > 0
        if (visit.swap !== null) this.right(visit.swap === gesture.product && should && (isShown(this.state) || isShown(this.old)), 'cerca un simile, e non dovrebbe', visit)
        else this.right(!should || !isShown(this.state) || !isShown(this.old) || this.state.shop.state !== 'open', 'non cerca un simile, e dovrebbe', visit)
        if (visit.swap !== null) this.count('cerca un simile')
      }
    }
    if (gesture?.kind === 'browse' && isOver) this.right(visit.browse === null || seenAs(visit.browse.seen.at(-1)) === seenAs({ furniture: gesture.furniture, shelf: gesture.shelf }), 'ha guardato un ripiano, e non lo ricorda', visit.browse)
    if (gesture && !isOver && person.gesture === null && gesture.kind !== 'pay') this.right(this.shaken || this.state.shop.state !== this.old.shop, 'smette a metà, e non è cambiato niente', before, person)
    if (gesture && !isOver && person.gesture === null) this.count('smette a metà')
    // se ne va senza niente: una causa sola, quella dell'articolo più in alto che mancava; se ne ha fatto a meno di tutti, è il prezzo
    // chi si chiude fuori mentre cercava un simile non aveva ancora finito: è uno di quelli mandati via
    const isSentAway = this.state.shop.state !== this.old.shop && was.swap !== null && !(gesture?.kind === 'miss' && isOver)
    if (visit.leaving && !was.leaving && !isSentAway && visit.taken.length === 0 && (this.givesUp(visit) || visit.list.every(({ went }) => went !== null))) {
      // chi non transige esce per quell'essenziale (CL-53); se no conta il più in alto che mancava, o per cui non bastavano i soldi
      const isLost = ({ went }: { readonly went: Went }): boolean => went === 'missing' || went === 'price', first = (this.givesUp(visit) ? visit.list.filter(({ matters }) => matters === 'essential') : visit.list).find(isLost)
      const cause = first?.went === 'missing' ? `missing ${first.product}` : `price ${(first ?? visit.list.find(({ went }) => went === 'without')!).product}`
      if (this.givesUp(visit)) this.count('lascia tutto')
      if (visit.browse) {
        // CL-145, CL-147: prima di arrendersi ne ha guardati tre, o tutti quelli che ci sono; e si dice quanti sono
        const day = Math.floor(this.state.now / DAY) + 1
        this.right(visit.browse.seen.length === 3 || this.nextToSee(visit, inLot(person.cell), this.state).length === 0, 'si arrende prima di aver guardato tre ripiani', visit.browse)
        if (this.nothing.day !== day) this.nothing = { day, lists: [] }
        this.nothing.lists.push(visit.list.map(({ product }) => product))
        this.count('non trova niente')
      }
      this.tally.causes.set(cause, (this.tally.causes.get(cause) ?? 0) + 1)
      this.count(first ? 'esce: mancava' : 'esce: prezzo')
    }
  }

  /** CO-51, CL-132, CL-134: sparisce solo sulla strada, e solo chi se ne stava andando; se era entrato ne resta un ricordo. */
  private gone(person: PersonState): void {
    this.right(person.kind === 'customer' && person.visit!.leaving && inLot(person.cell)[1] === CURB, 'è sparito', person)
    const { group, party, taken } = person.visit!, before = this.known.get(group), mine = this.state.groups.find(({ id }) => id === group), past = this.state.history.visits.find(({ id }) => id === person.id)
    if (this.entered.has(person.id)) {
      const came = today(party!.came), now = { last: came, visits: (before?.visits ?? 0) + 1 }
      this.known.set(group, now)
      this.right(mine?.visits === now.visits && mine.last === came, 'del suo gruppo non c’è il ricordo giusto', mine, now)
      this.right(past !== undefined && this.isNow(past.left) && seenAs(past.taken) === seenAs(taken), 'della sua visita non resta la storia giusta', past, person)
    } else this.right(past === undefined && (mine?.visits ?? 0) === (before?.visits ?? 0), 'non è mai entrato, e lo si ricorda', past)
    this.count('è uscito')
  }

  /** CL-60, CL-78: davanti a un ripiano nessuno aspetta, neanche se lì c'è già qualcuno. */
  private together(): void {
    const picking = new Set<number>()
    for (const { from, cell, gesture, visit } of this.customers()) {
      if (from !== null || !visit!.aim || !this.placesOf(visit!.aim).some((one) => same(one, inLot(cell)))) continue
      this.right(gesture !== null || this.shaken, 'è davanti al suo ripiano, e aspetta', visit)
      if (gesture?.kind === 'pick' && picking.has(cell)) this.count('prendono insieme')
      if (gesture?.kind === 'pick') picking.add(cell)
    }
  }

  // ---------------------------------------------------------------- la cassa

  private tills(): void {
    const { state, old } = this, tills = state.furniture.filter(({ model, state: stage }) => model === CHECKOUT && stage === 'ready')
    for (const { checkout, people, coming } of state.lines) {
      const till = this.pieceOf(checkout), front = this.frontOf(till), queue = people.map(({ who }) => state.people.find(({ id }) => id === who)!)
      this.right(till.state === 'ready' && queue.every(Boolean) && people.length + coming.length > 0, 'una fila strana', state.lines)
      // CL-90: l'ordine è quello d'arrivo, e il primo sta davanti alla cassa
      const before = old.lines.find((line) => line.checkout === checkout)?.people.map(({ who }) => who) ?? [], stayed = before.filter((who) => people.some((one) => one.who === who))
      this.right(seenAs(people.slice(0, stayed.length).map(({ who }) => who)) === seenAs(stayed), 'qualcuno ha saltato la fila', before, people)
      const first = queue[0]
      if (first && first.from === null && first.wake === null) this.right(same(inLot(first.cell), front), 'il primo della fila non va avanti', first, front)
      const still = queue.filter(({ from, wake }) => from === null && wake === null).map(({ cell }) => cell)
      // CL-91: ognuno la sua casella, se dritto davanti alla cassa ce n'è per tutti (con un'altra cassa vicina le caselle possono essere sue)
      if (tills.length === 1 && queue.length <= Math.min(5, this.straight(till))) this.right(new Set(still).size === still.length, 'due in fila nella stessa casella', still)
      if (queue.length > (this.seen.get('fila più lunga') ?? 0)) this.seen.set('fila più lunga', queue.length)
      // chi ci sta andando ha scelto quella giusta
      for (const id of coming) {
        const person = state.people.find((one) => one.id === id)!, was = old.lines.find((line) => line.checkout === checkout)?.coming.includes(id)
        if (!was) this.rightTill(person, till, tills)
      }
      this.served(till, first)
      // CL-90 e CL-160: chi aspetta fermo a una cassa chiusa va a quella che apre, o almeno a una che ha le buste; resta solo chi sta già pagando
      if (tills.some((other) => this.rankOf(other, state) < this.rankOf(till, state))) {
        const paying = state.people.flatMap(({ gesture }) => (gesture?.kind === 'scan' ? [gesture.customer] : []))
        this.right(queue.every(({ id, from, wake }) => paying.includes(id) || from !== null || wake !== null), 'aspetta a una cassa chiusa, e ce n’è una migliore', people)
        this.count('lascia una cassa chiusa')
      }
    }
    const scans = old.people.filter(({ gesture }) => gesture?.kind === 'scan')
    for (const cashier of scans) this.scanned(cashier)
    for (const { gesture, since, wake } of state.people) if (gesture?.kind === 'scan' && this.isNow(since) && !scans.some((one) => one.since === since)) {
      const customer = state.people.find(({ id }) => id === gesture.customer)!, till = this.pieceOf(gesture.checkout), pieces = customer.goods.reduce((sum, { units }) => sum + units, 0)
      this.right(state.lines.some(({ checkout, people }) => checkout === till.id && people[0]?.who === customer.id) && same(inLot(customer.cell), this.frontOf(till)), 'serve chi non è il primo', gesture)
      this.right(till.shelves[0].units >= 1, 'serve senza buste (CL-160)', till.shelves)
      this.right(wake! - since === Math.max(1.2 * MIN, 0.25 * MIN * pieces) + MIN, 'uno scontrino in un altro tempo (CL-86)', wake! - since, pieces)
      this.count('scontrino cominciato')
    }
    const added = state.money.rows.length - old.rows, sales = scans.filter(({ wake }) => this.isNow(wake)).length
    if (Math.floor(state.now / DAY) === Math.floor(old.now / DAY)) this.right(state.money.rows.slice(state.money.rows.length - Math.max(0, added)).filter(({ kind }) => kind === 'sale').length === sales, 'scontrini e righe del registro non tornano', added, sales)
  }
  /** CL-90, CL-160: la più vicina fra quelle in cui qualcuno serve, o ci sta andando, e ci sono le buste; se no fra quelle con le buste; se no la più vicina. */
  private rightTill(person: PersonState, chosen: FurnitureState, tills: readonly FurnitureState[]): void {
    const from = inLot(person.from !== null && this.isNow(person.since) ? person.from : person.cell)
    const right = [this.state, this.old].some((when) => {
      const ways = tills.map((till) => ({ till, rank: this.rankOf(till, when), steps: this.roads.steps(from, [this.frontOf(till)], 'customer') }))
      const among = ways.filter(({ rank }) => rank === Math.min(...ways.map((way) => way.rank)))
      return among.some(({ till, steps }) => till.id === chosen.id && steps === Math.min(...among.map((way) => way.steps)))
    })
    this.right(right, 'va a un’altra cassa', from, chosen.id)
    this.count(tills.length > 1 ? 'sceglie fra più casse' : 'va alla cassa')
  }
  private bagsIn(till: FurnitureState, when: Copy | State): number { return when.furniture.find(({ id }) => id === till.id)?.shelves[0].units ?? 0 }
  private isOpen(till: FurnitureState, when: Copy | State): boolean {
    return this.bagsIn(till, when) > 0 && this.doing(when).some(({ work }) => work.kind === 'serve' && work.station === till.id)
  }
  /** Quale viene prima: 0 una aperta, 1 una che ha le buste, 2 una che non ne ha più. */
  private rankOf(till: FurnitureState, when: Copy | State): number { return this.isOpen(till, when) ? 0 : this.bagsIn(till, when) > 0 ? 1 : 2 }
  /** PA-32: ciò che ognuno sta facendo è il primo della sua lista. Gli altri lavori aspettano, e non contano. */
  private doing({ tasks }: Copy | State): State['tasks'] { return tasks.filter((task) => tasks.find(({ who }) => who === task.who) === task) }
  /** PA-34: se c'è chi serve, delle buste, e il primo è al suo posto, lo si sta servendo. */
  private served(till: FurnitureState, first: PersonState | undefined): void {
    const { state } = this, task = this.doing(state).find(({ work }) => work.kind === 'serve' && work.station === till.id), cashier = state.people.find(({ id }) => id === task?.who)
    if (!cashier || !first || first.from !== null || first.wake !== null && first.gesture === null && this.isNow(first.wake)) return
    const [behind] = this.behind(till)
    if (cashier.from === null && cashier.wake === null && same(inLot(cashier.cell), behind) && same(inLot(first.cell), this.frontOf(till)) && till.shelves[0].units > 0) {
      this.right(cashier.gesture !== null, 'nessuno serve il primo della fila, e si potrebbe', cashier, first)
    }
  }
  /** CL-92, CL-159, SV-01, SV-03, SO-17: tutto insieme, una volta sola. */
  private scanned(cashier: PersonState): void {
    const { state, old } = this, gesture = cashier.gesture!
    if (gesture.kind !== 'scan') return
    const now = state.people.find(({ id }) => id === cashier.id)
    if (!this.isNow(cashier.wake)) { this.right(seenAs(now?.gesture) === seenAs(gesture) && now?.wake === cashier.wake, 'uno scontrino cominciato non si finisce (PA-33)', cashier, now); return }
    const was = old.people.find(({ id }) => id === gesture.customer)!, customer = state.people.find(({ id }) => id === gesture.customer), taken = was.visit!.taken
    const row = state.money.rows.filter(({ kind, at }) => kind === 'sale' && this.isNow(at)).find(({ about }) => about === gesture.checkout), pieces = taken.reduce((sum, { units }) => sum + units, 0)
    const before = old.furniture.find(({ id }) => id === gesture.checkout)!.shelves[0].units, bags = Math.min(before, Math.ceil(pieces / 10))
    const income = taken.reduce((sum, { product, units }) => sum + units * SOLD[product][0], 0), goods = taken.reduce((sum, { product, units }) => sum + units * PRODUCTS[product].cost, 0), cost = bags * PRODUCTS[BAGS].cost
    if (!row) return this.wrong('ha pagato, e non c’è lo scontrino', gesture)
    this.right(row.amount === income && row.profit === income - goods - cost, 'lo scontrino dice un’altra cifra (CL-64, SO-17)', row, { income, goods, cost })
    this.right(seenAs(row.lines) === seenAs([...taken, { product: BAGS, units: bags, price: 0 }]), 'sullo scontrino c’è altro (CL-159)', row.lines, taken)
    this.right(customer !== undefined && customer.visit!.leaving && customer.goods.length === 0, 'ha pagato, e non se ne va', customer)
    Object.assign(this.tally, { receipts: this.tally.receipts + 1, income: this.tally.income + income, goods: this.tally.goods + goods, bags: this.tally.bags + cost })
    // SV-03: al primo acquisto di un gruppo, e a quello soltanto
    this.earned += this.buyers.has(was.visit!.group) ? 2 : 2 + 3
    this.buyers.add(was.visit!.group)
    this.count('scontrino')
  }

  /** SO-17, SO-34, CL-97, CL-134, SV-01: il conto del giorno e i livelli, sempre uguali a quelli del quaderno. */
  private account(): void {
    const { state, old } = this, { money, growth } = state, day = money.days.at(-1)!, { profit } = day, { tally } = this
    const rows = money.rows.filter(({ at }) => at > old.now || at === old.now && this.shaken), whole = levelWith(this.earned + this.start.xp)
    if (rows.length > 0 && money.rows.length - old.rows === rows.length) this.right(money.balance - old.balance === rows.reduce((sum, { amount }) => sum + amount, 0), 'il saldo non torna con le righe', rows, old.balance, money.balance)
    const theirs = { receipts: day.receipts, income: profit.income, goods: 0 - profit.goods, bags: 0 - profit.bags, closing: day.closing, causes: day.causes.map(({ cause, product, customers }) => `${cause} ${product}: ${customers}`).sort((a, b) => (a < b ? -1 : 1)) }
    const ours = { receipts: tally.receipts, income: tally.income, goods: tally.goods, bags: tally.bags, closing: tally.closing, causes: [...tally.causes].map(([cause, customers]) => `${cause}: ${customers}`).sort((a, b) => (a < b ? -1 : 1)) }
    this.right(seenAs(theirs) === seenAs(ours), 'il conto del giorno non torna', { gioco: theirs, quaderno: ours })
    // CL-145: un avviso al giorno, con quanti non hanno trovato niente, e uno dei prodotti che cercavano di più
    const { lists } = this.nothing.day === Math.floor(this.state.now / DAY) + 1 ? this.nothing : { lists: [] }, said = this.state.notices.filter(({ code, since }) => code === 'customers.foundNothing' && Math.floor(since / DAY) === Math.floor(this.state.now / DAY)).map(({ data }) => data as { customers: number; product: CatalogId })
    const many = (product: CatalogId): number => lists.filter((list) => list.includes(product)).length
    this.right(said.length === Math.min(1, lists.length) && said.every(({ customers, product }) => customers === lists.length && lists.flat().every((one) => many(one) <= many(product))), 'l’avviso di chi non ha trovato niente è sbagliato', said, lists)
    this.right(growth.xp === whole.xp && growth.level === whole.level && growth.points === whole.points, 'gli XP non tornano', growth.xp, whole)
  }

  // ---------------------------------------------------------------- attrezzi

  private customers(): readonly PersonState[] { return this.state.people.filter(({ kind }) => kind === 'customer') }
  private hoped(day: number): readonly Hope[] {
    const isNew = this.openDays < 7, name = `${day} ${isNew}`
    let all = this.hopes.get(name)
    if (!all) this.hopes.set(name, all = hopesOf(this.state.seed, day, isNew))
    return all
  }
  private lineOf({ id }: PersonState, when: Copy | State = this.state): State['lines'][number] | undefined { return when.lines.find(({ people, coming }) => coming.includes(id) || people.some(({ who }) => who === id)) }
  private pieceOf(id: Id): FurnitureState { return this.state.furniture.find((one) => one.id === id) ?? this.wrong('un arredo che non c’è', id) }
  private isFull(at: Cell): boolean { return this.state.furniture.some(({ model, place, state: stage }) => stage !== 'ghost' && model in MODELS && Array.from({ length: MODELS[model].wide }, (_, i): Cell => (place.facing % 2 === 0 ? [place.col - 48 + i, place.row - 66] : [place.col - 48, place.row - 66 + i])).some((one) => same(one, at))) }
  private placed({ model, place }: FurnitureState): { readonly model: CatalogId; readonly spot: Spot } { return { model, spot: [place.col - 48, place.row - 66, place.facing] } }
  private map(): Roads {
    const there = this.state.furniture.filter(({ model, state: stage }) => stage !== 'ghost' && model in MODELS)
    return new Roads(there.map((one) => this.placed(one)), there.filter(({ model, state: stage }) => model === CHECKOUT && stage === 'ready').map((one) => this.placed(one)))
  }
  /** PA-124: le caselle della sala da cui si arriva a quel ripiano. */
  private placesOf({ furniture, shelf }: Shelf): readonly Cell[] {
    const piece = this.state.furniture.find(({ id }) => id === furniture)
    return piece ? this.roads.before(this.placed(piece), shelf).filter((one) => letter(one) === 'S') : []
  }
  private frontOf({ place: { col, row, facing } }: FurnitureState): Cell { return beside([col - 48, row - 66], facing) }
  /** Quante caselle libere ha dritto davanti, con quella di chi paga. */
  private straight(till: FurnitureState): number {
    let at = this.frontOf(till), many = 0
    while (letter(at) === 'S' && !this.isFull(at)) { many++; at = beside(at, till.place.facing) }
    return many
  }
  private behind({ place: { col, row, facing } }: FurnitureState): readonly Cell[] { return [beside([col - 48, row - 66], (facing + 2) % 4)] }
  /** I ripiani in sala con quel cartellino, e quelli che ne hanno ancora (CL-139), a cui un cliente arriva. */
  private shelvesOf(product: CatalogId, when: Copy | State = this.state): readonly Shelf[] {
    return when.furniture.filter(({ model, state: stage, id }) => stage === 'ready' && MODELS[model]?.room === 'S' && model !== CHECKOUT && this.state.furniture.some((one) => one.id === id))
      .flatMap(({ id, shelves }) => shelves.flatMap((one, i) => (one.label === product || one.product === product ? [{ furniture: id, shelf: i + 1 }] : [])))
  }
  /** Quanti ne può prendere lui: quelli che un altro sta già prendendo non contano (ME-05). */
  private leftFor({ furniture, shelf }: Shelf, product: CatalogId, person: PersonState, when: Copy | State): number {
    const spot = when.furniture.find(({ id }) => id === furniture)?.shelves[shelf - 1]
    if (spot?.product !== product) return 0
    return spot.units - when.people.reduce((sum, { id, gesture }) => sum + (id !== person.id && gesture?.kind === 'pick' && gesture.place.furniture === furniture && gesture.place.shelf === shelf ? gesture.units : 0), 0)
  }
  private picture(): NonNullable<CrowdWatcher['photo']> {
    const asked = new Set(Object.keys(SOLD).filter((product) => this.families.has(familyOf(product))))
    return { asked, shown: new Set([...asked].filter((product) => this.state.furniture.some(({ model, state: stage, shelves }) => stage === 'ready' && MODELS[model]?.room === 'S' && shelves.some(({ label }) => label === product)))) }
  }
  /** CL-38: una famiglia è aperta da quando ha avuto un ripiano in sala. */
  private openFamilies(): void {
    for (const { model, state: stage, shelves } of this.state.furniture) if (stage === 'ready' && MODELS[model]?.room === 'S') for (const { label } of shelves) if (label !== null && label in SOLD) this.families.add(familyOf(label))
  }
  private copy(): Copy {
    const { now, people, furniture, lines, tasks, shop, money } = this.state
    return structuredClone({ now, people, furniture, lines, tasks, shop: shop.state, balance: money.balance, rows: money.rows.length })
  }
}
const today = (at: number): number => Math.floor(at / DAY) + 1
