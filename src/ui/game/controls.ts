// Che cosa si sta facendo nel negozio: che cosa è aperto, che cosa si ha in mano, come si guarda. Senza React: qui arrivano i gesti del mouse
// dal negozio 3D, e da qui partono i comandi. Chi disegna lo legge con `useControls`.
import type { RulesClient, Watched } from '@/runtime/client'
import type { CatalogId, Cents, Edge, Id, Named, Tint, Time } from '@/shared/basics'
import type { Command, PaintSpot } from '@/shared/commands'
import type { Notice } from '@/shared/notices'
import type { BuildPage, Quote, WallQuote } from '@/shared/pages/build'
import type { OrderPage } from '@/shared/pages/order'
import type { Reason } from '@/shared/reasons'
import type { Thing, World, WorldEvent } from '@/shared/world'
import type { Memory, Remembered } from '../memory'
import { entryFor } from '../manual/where'
import { goalOf } from '../notices/goal'
import type { ReadHere } from '../notices/own'

/** Le sezioni del tablet (SC-71); le impostazioni, che si aprono dall'ingranaggio, e il manuale, dal «?». Una compare quando dentro c'è qualcosa da usare (SC-15). */
export type Section = 'build' | 'products' | 'finance' | 'settings' | 'manual'

/** Di che cosa è una scheda (SC-59): di un arredo, che si dice con il suo numero, di un cliente, di un pezzo di muro, dal lato cliccato, o di ciò che nel negozio è uno solo. */
export type Subject = Id | { readonly person: Id } | { readonly wall: Edge; readonly side: 0 | 1 } | 'dock' | 'truck' | 'owner' | 'sign'

/** Che cosa è aperto. È uno solo, quindi due riquadri insieme non si possono scrivere (SC-03). */
export type Open = Readonly<
  | { is: 'nothing' }
  | { is: 'tablet'; section: Section }
  | { is: 'card'; of: Subject; shelf: number | null }               // la scheda di una cosa, già su un ripiano se si è cliccato quello (SC-36)
  | { is: 'notices'; week: boolean }                                // la finestrella della campana: gli avvisi da sistemare, o quelli di sette giorni (SC-124)
  | { is: 'opening'; show: 'now' | 'skipped' }                      // la finestrella dello stato: aprire, chiudere, gli orari, il salto (SC-133), o il riepilogo di uno appena fatto (SC-137)
  | { is: 'placing'; model: CatalogId; price: Cents; quote: Quote | null }   // un arredo da comprare, in mano; il preventivo cambia con il saldo
  | { is: 'moving'; what: Named }                                   // uno da spostare: è gratis (CO-65)
  | ({ is: 'walls' } & Walls)                                       // un pezzo di muro da mettere, uno per clic, finché non si smette (SC-44)
  | { is: 'movingWall'; piece: CatalogId; from: Edge }              // un pezzo di muro da spostare: è gratis anche lui (CO-33)
  | ({ is: 'painting' } & Painting)                                 // «Dipingi» (SC-51)
>
/** Mentre si costruisce: che pezzo si ha in mano, che cosa coprirebbe, quanti se ne sono messi da quando si è cominciato e quanto si è speso. */
export interface Walls {
  readonly piece: CatalogId; readonly price: Cents
  readonly quote: WallQuote | null                                // cambia con il saldo
  /** La sagoma è su un muro: che cosa c'è lì e quanto torna, e il saldo dopo il clic (CO-128). */
  readonly covers: Pick<HeldEvent, 'replaces' | 'after'> | null
  readonly placed: number; readonly spent: Cents
}
/** Che cosa dipinge il pennello, con quale tinta, e che cosa si è già passato: si paga niente, e vale solo con «Applica» (CO-112, CO-119). */
export interface Painting {
  readonly part: 'walls' | 'floor'; readonly whole: boolean
  readonly tint: Tint | null                                      // `null`: i colori con cui il negozio è nato
  readonly dropper: boolean                                       // si sta scegliendo un colore dal negozio (CO-116)
  readonly spots: readonly PaintSpot[]
}
type HeldEvent = Extract<WorldEvent, { is: 'held' }>
/** Dove porta un salto (SC-04): a una cosa nel negozio, che si va a vedere e apre la sua scheda, o a una pagina del tablet, già nel punto giusto. */
export type Goal = Readonly<
  | { to: 'card'; of: Subject; shelf?: number }
  | { to: 'settings'; page?: Remembered['settings']['page'] }      // senza, «Partita»
  | { to: 'opening' }
  | { to: 'shop' }                                                  // il negozio, tutto: ciò che si cerca è lì da cliccare
  | { [Name in 'build' | 'products' | 'finance' | 'manual']: { to: Name; at: Partial<Remembered[Name]> } }['build' | 'products' | 'finance' | 'manual']
>
/** Che cosa si legge nel negozio accanto al puntatore, o accanto alla sagoma. */
export type Beside = Readonly<
  | { is: 'thing'; about: About; shelf: number | null }             // SC-35
  | { is: 'ghost'; why: Reason | null }                             // SC-41: il prezzo, o perché lì non si può
  | { is: 'refusal'; why: Reason; above: boolean }                  // SC-39: nel negozio accanto al puntatore, in un riquadro sopra il pulsante
>
/** Un salto, mentre il tempo corre: da quando è partito, a che ora è arrivato, fino a quando va (SC-137). */
export interface Skipping { readonly from: Time; readonly now: Time; readonly until: Time }
export type About = NonNullable<Extract<WorldEvent, { is: 'over' }>['about']>

export interface Now {
  readonly open: Open
  /** Come si chiama la pagina da cui si è saltati qui: «‹ Magazzino» (SC-04). `null` se ci si è arrivati da sé. */
  readonly back: string | null
  readonly beside: Beside | null
  readonly wallsUp: boolean
  /** Si guarda da fuori, con l'edificio chiuso (AS-56). */
  readonly outside: boolean
  readonly grid: boolean
  /** `null` se non si sta saltando. Finché dura si vede solo la sua finestrella, e nient'altro si apre o si comanda (PA-84). */
  readonly skipping: Skipping | null
  /** Quali avvisi della pagina si sono già letti: alle regole non si dice, perché non li conoscono. */
  readonly readHere: ReadHere
  /** Con questa qualità il computer fa fatica (SC-154). Appena chi gioca ne sceglie un'altra non più: ha già deciso. */
  readonly slow: boolean
}

export interface Controls {
  now(): Now
  /** Chiama `tell` a ogni cambiamento di `now`. Restituisce ciò che smette. */
  watch(tell: () => void): () => void
  /** In che punto dello schermo va la scritta `beside`, e quanto copre la scheda a destra: subito, e poi a ogni movimento. Non passa da React, perché può cambiare a ogni fotogramma. */
  follow(move: (x: number, y: number, covered: number) => void): () => void

  openTablet(section: Section): void
  /** Il «?», e il tasto H: apre il manuale sulla voce di ciò che si ha davanti, o dov'era rimasto (SC-157). `from`: come in `go`. */
  openManual(from: string | null): void
  /** La campana, e il tasto N: apre la finestrella degli avvisi, dall'inizio, o la chiude (SC-124). */
  toggleNotices(): void
  /** Lo stato del negozio, nella barra in alto: apre «Apertura», o la chiude (SC-133). */
  toggleOpening(): void
  /** «e altri 2», nella riga che passa sotto la campana: la apre e basta. */
  openNotices(): void
  /** «Mostra»: gli ultimi sette giorni, o solo quelli da sistemare. La finestrella resta aperta. */
  showWeek(on: boolean): void
  /** Un avviso che nella finestrella si è visto: quando la si chiude è letto (SC-126). */
  saw(notice: Pick<Notice, 'id' | 'since'>): void
  /** Un clic su un avviso porta lì (SC-127), e vuol dire che lo si è letto. `from`: come in `go`. */
  goToNotice(notice: Pick<Notice, 'id' | 'since' | 'goTo'>, from: string | null): void
  /** Salta altrove. `from`: il nome della pagina che si lascia, a cui poi si può tornare; `null` se ci si va da sé, e la strada fatta non conta più. */
  go(goal: Goal, from: string | null): void
  /** «‹»: un passo indietro, nello stesso punto in cui si era. La vista resta dov'è. */
  back(): void
  /** «Compra»: il tablet si abbassa e la sagoma segue il puntatore (CO-40). `price` è quello che si è letto. */
  take(model: CatalogId, price: Cents): void
  /** «Sposta» (SC-43). Finché non si clicca, la cosa resta dov'è: con Esc non cambia niente (CO-67). */
  move(what: Named): void
  /** Un pezzo di muro in mano (SC-44). Se se ne ha già uno si cambia pezzo, e i conti vanno avanti (decisione 68). */
  buildWall(piece: CatalogId, price: Cents): void
  moveWall(piece: CatalogId, from: Edge): void
  /** «Dipingi». `spots`: ciò che è già scelto, se si arriva dalla sua scheda; `first`: la tinta con cui si comincia la prima volta; `from`: come in `go`. */
  paint(spots: readonly PaintSpot[], first: Tint, from: string | null): void
  /** Cambia il pennello: che cosa dipinge, con che tinta, o il contagocce. */
  brush(change: Partial<Omit<Painting, 'spots'>>): void
  /** «Annulla»: ciò che si è passato torna com'era, e il pennello resta in mano (CO-119). */
  wipe(): void
  /** «Applica»: un comando solo per tutto ciò che si è passato. Il pennello resta in mano. `button`: come in `give`. */
  applyPaint(button: Point): void
  /** «Demolisci», prima di confermare: quel pezzo diventa rosso (SC-45). `null`: non più. */
  previewRemoval(at: Edge | null): void
  /** Esc, la ✕, un clic sul negozio vuoto. Dice se c'era qualcosa da chiudere. */
  close(): boolean
  turn(): void
  /** «Muri». Da fuori sono già tutti alti: allora riapre l'edificio, e li lascia su. */
  toggleWalls(): void
  /** «Fuori»: chiude l'edificio e lo riapre. Si riapre da solo se si prende in mano qualcosa, o si va a vedere una cosa che sta dentro. */
  toggleOutside(): void
  toggleGrid(): void
  flyTo(where: Parameters<World['flyTo']>[0]): void
  steer(how: Parameters<World['steer']>[0]): void
  /** Quanto copre la scheda, a destra. Le due barre ci sono sempre, e il negozio lo sa da subito. */
  covered(right: number): void
  pause(on: boolean): void
  /**
   * Il comando di un pulsante, che sullo schermo è in quel punto. Se nell'ultimo istante qualcosa è cambiato e le regole dicono di no, il
   * motivo si legge sopra di lui (SC-39). `heard`: che cosa fare quando rispondono; `done` è falso se hanno rifiutato.
   */
  give(command: Command, button: Point, heard?: (done: boolean) => void): void
  /** Un clic su ciò che sta sopra il negozio, in quel punto. Se è il primo di un doppio clic e lì intanto è rimasto il negozio, il secondo non vale. */
  clicked(at: Point): void
  /** Il tempo corre verso la prossima apertura: a che ora è arrivato. */
  skipping(now: Time, until: Time): void
  /** C'è di nuovo il negozio intero: se si stava saltando si è arrivati, e si legge che cosa è successo intanto. */
  skipped(): void
  /** Chi gioca ha cambiato qualità. */
  newQuality(): void
  /** Ciò che il negozio dice del mouse, o che il computer fa fatica. */
  hear(event: WorldEvent): void
  /** Si chiude la partita. */
  end(): void
}

/** Quanto coprono le due barre, in punti: il negozio mette ciò che si guarda nel mezzo di quello che resta (SC-28). */
const BARS = { top: 44, bottom: 56, left: 0 }
/** Quanto resta un rifiuto nel negozio, in millesimi di secondo veri (SC-39). */
const REFUSAL = 4_000
/** Dopo quanto se ne va ciò che si legge accanto a un puntatore fermo: se no resta sopra ai clienti che passano lì (SC-35). Più di un rifiuto: passato quello, il nome si rilegge. */
const RESTING = 5_000
/** Quando due clic sono uno doppio: in millesimi di secondo veri, e in punti. Come per «Compra», dove li conta il negozio 3D. */
const DOUBLE = { within: 500, near: 10 }

export interface Point { readonly x: number; readonly y: number }

/** Una pagina da cui si è saltati altrove: com'era, per ritrovarla uguale. */
interface Step { readonly name: string; readonly open: Open; readonly kept: Remembered }

/** `memory`: dov'è rimasto il tablet, sezione per sezione. `report`: a chi dire che qualcosa si è rotto. */
export function createControls(rules: RulesClient, world: World, memory: Memory, report: (error: unknown) => void): Controls {
  let state: Now = { open: { is: 'nothing' }, back: null, beside: null, wallsUp: false, outside: false, grid: false, skipping: null, readHere: {}, slow: false }
  // le pagine da cui si è saltati, una dietro l'altra. Chi apre qualcosa da sé comincia una strada nuova
  let way: readonly Step[] = []
  // gli avvisi che la finestrella ha fatto vedere, ognuno con la sua ora
  const seen = new Map<Id, Time>()
  // l'ultimo clic sull'interfaccia. Finché c'è, uno nel negozio lì vicino può essere il secondo di un doppio clic
  let clicked: { readonly at: Point; readonly forget: ReturnType<typeof setTimeout> } | null = null
  const watchers = new Set<() => void>(), followers = new Set<(x: number, y: number, covered: number) => void>()
  // ciò che si potrebbe leggere accanto al puntatore: si vede il primo che c'è, in quest'ordine
  let refused: (Extract<Beside, { is: 'refusal' }> & { readonly at: Point }) | null = null
  let ghost: (Extract<Beside, { is: 'ghost' }> & { readonly at: Point }) | null = null
  let pointed: (Extract<Beside, { is: 'thing' }> & { readonly at: Point }) | null = null
  // dov'è il puntatore da quando si legge quella cosa, e se è lì da troppo: finché non si muove e non c'è niente di nuovo da dire, non si legge più
  let rest: { readonly at: Point; readonly says: string; readonly hide: ReturnType<typeof setTimeout>; over: boolean } | null = null
  let point: Point = { x: 0, y: 0 }, covered = 0
  let quoted: Watched | null = null
  // cambia ogni volta che si prende in mano qualcosa: chi risponde tardi sa se si sta ancora parlando di quella
  let hand = 0
  // l'ultima tinta scelta: la prossima volta si ricomincia da quella
  let lastTint: Tint | null | undefined
  let forget: ReturnType<typeof setTimeout> | null = null
  const cover = (right: number): void => {
    covered = right
    world.covered({ ...BARS, right })
    place()
  }
  // prima che il negozio si apra: la prima inquadratura è già quella giusta, la stessa del tasto 0
  cover(0)

  function set(change: Partial<Now>): void {
    state = { ...state, ...change }
    for (const tell of watchers) tell()
  }

  function place(): void { for (const move of followers) move(point.x, point.y, covered) }

  /** Riscrive ciò che si legge accanto al puntatore. A React arriva solo se cambia la scritta: se si sposta e basta, si sposta e basta. */
  function write(): void {
    const next = refused ?? ghost ?? pointed
    if (next) {
      point = next.at
      place()
    }
    if (!sameWords(state.beside, next)) set({ beside: next })
  }

  function refuse(why: Reason, at: Point, above = false): void {
    // con due clic svelti arrivano due rifiuti: si legge l'ultimo, e per tutto il suo tempo
    if (forget) clearTimeout(forget)
    refused = { is: 'refusal', why, above, at }
    forget = setTimeout(settle, REFUSAL)
    write()
  }
  /** Il rifiuto se ne va: sono passati i quattro secondi, o si è fatto altro. */
  function settle(): void {
    if (forget) clearTimeout(forget)
    forget = null
    if (!refused) return
    refused = null
    write()
  }

  /** Se il puntatore è fermo da un po' su una cosa di cui si direbbe sempre lo stesso. Chi le passa davanti non fa ricominciare il conto; un numero che cambia sì. */
  function isResting(at: Point, thing: Thing, about: About): boolean {
    const says = JSON.stringify([thing, about])
    if (rest && rest.says === says && rest.at.x === at.x && rest.at.y === at.y) return rest.over
    if (rest) clearTimeout(rest.hide)
    rest = { at: { x: at.x, y: at.y }, says, over: false, hide: setTimeout(() => {
      if (rest) rest.over = true
      pointed = null
      write()
    }, RESTING) }
    return false
  }

  /** Apre una cosa, e quella di prima si chiude da sé. `along`: la strada fatta per arrivarci. */
  function show(open: Open, along: readonly Step[] = []): void {
    if (state.skipping) return
    const before = state.open
    settle()
    if (holdsSomething(open)) comeIn()
    if (holdsSomething(before)) {
      hand++
      quoted?.stop()
      quoted = null
      world.hold(null)
      ghost = null
    }
    if (before.is === 'painting') world.preview(null)
    if (open.is === 'card') world.select(thingOf(open.of))
    else if (before.is === 'card') world.select(null)
    // quelli che aggiunge la pagina hanno un numero sotto lo zero
    const read = [...seen.keys()].filter((id) => id > 0), own = [...seen].filter(([id]) => id < 0)
    if (read.length > 0) rules.send({ do: 'notice.read', notices: read }).catch(report)
    seen.clear()
    way = along
    set({ open, back: way.at(-1)?.name ?? null, ...(own.length > 0 ? { readHere: { ...state.readHere, ...Object.fromEntries(own) } } : {}) })
    write()
  }

  function comeIn(): void {
    if (!state.outside) return
    set({ outside: false })
    look()
  }
  /** Va a vedere una cosa. Lo scarico, il camion e l'insegna si vedono anche da fuori; il resto no. */
  function flyTo(where: Parameters<World['flyTo']>[0]): void {
    if (where === 'owner' || (where !== 'all' && !('dock' in where || 'truck' in where || 'sign' in where))) comeIn()
    world.flyTo(where)
  }

  /** «Prodotti» si riapre dov'era, ma non su «Ordini inviati» se intanto sono arrivati tutti: lì non c'è più niente. */
  function leaveNoOrders(): void {
    const isThere = (): boolean => memory.now().products.page === 'sent'
    if (!isThere()) return
    const asked = rules.watch<OrderPage>({ page: 'order' }, (page) => {
      asked.stop()
      if (page?.sent === 0 && isThere()) memory.keep('products', { page: 'order' })
    })
  }

  function openNotices(): void {
    memory.point('notices').top = 0
    show({ is: 'notices', week: false })
  }
  function go(goal: Goal, from: string | null): void {
    if (state.skipping) return
    const along = from === null ? [] : [...way, { name: from, open: state.open, kept: memory.now() }]
    if (goal.to === 'card') {
      show({ is: 'card', of: goal.of, shelf: goal.shelf ?? null }, along)
      flyTo(thingOf(goal.of))
    } else if (goal.to === 'shop') {
      show({ is: 'nothing' })
      comeIn()
      world.flyTo('all')
    } else if (goal.to === 'opening') {
      show({ is: 'opening', show: 'now' }, along)
    } else {
      if (goal.to === 'settings') memory.keep('settings', { page: goal.page ?? 'game' })
      else memory.keep(goal.to, goal.at)
      show({ is: 'tablet', section: goal.to }, along)
    }
  }

  function put({ what, at, again }: Extract<WorldEvent, { is: 'place' }>): void {
    const { open } = state, mine = hand
    if ('side' in at && open.is === 'walls') return putWall(open, at)
    if ('side' in at && open.is === 'movingWall') {
      rules.send({ do: 'wall.move', from: open.from, to: at }).then((reply) => {
        world.answer(reply)
        if (reply.ok && hand === mine) show({ is: 'nothing' })
      }).catch(report)
      return
    }
    // in mano c'è solo ciò che ci hanno messo `take` e `move`: un arredo
    if (!isInHand(open) || !('model' in what) || 'side' in at) throw new Error('il negozio posa una cosa che nessuno ha in mano')
    const isMoving = open.is === 'moving'
    rules.send(isMoving ? { do: 'furniture.move', furniture: open.what.id, place: at } : { do: 'furniture.buy', model: open.model, place: at, cost: open.quote?.price ?? open.price }).then((reply) => {
      world.answer(reply)
      // posato uno, la mano resta vuota; con Maiusc ne resta in mano un altro da comprare (SC-42). Se intanto si è fatto altro, non si tocca niente
      if (reply.ok && (isMoving || !again) && hand === mine) show({ is: 'nothing' })
    }).catch(report)
  }

  /** Un pezzo per clic, e resta in mano (SC-44). Si paga il prezzo che si legge, e torna l’80% di ciò che copre. */
  function putWall({ piece, price, quote, covers }: Walls, at: Edge): void {
    const mine = hand, cost = quote?.price ?? price, value = covers?.replaces?.back ?? 0
    rules.send({ do: 'wall.put', piece, at, cost, value }).then((reply) => {
      world.answer(reply)
      if (reply.ok && hand === mine && state.open.is === 'walls') set({ open: { ...state.open, placed: state.open.placed + 1, spent: state.open.spent + cost - value } })
    }).catch(report)
  }

  /** Il pennello, o il contagocce, e ciò che si vede nel negozio prima di «Applica». */
  function showBrush({ part, whole, dropper, tint, spots }: Painting): void {
    world.hold(dropper ? { dropper: true } : { brush: part, whole })
    world.preview(spots.length > 0 ? { spots, tint } : null)
  }
  function repaint(change: Partial<Painting>): void {
    if (state.open.is !== 'painting') return
    const open = { ...state.open, ...change }
    set({ open })
    if (open.tint !== null) lastTint = open.tint
    showBrush(open)
  }

  return {
    now: () => state,
    watch(tell) {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    follow(move) {
      followers.add(move)
      move(point.x, point.y, covered)
      return () => followers.delete(move)
    },

    openTablet(section) {
      // l'ingranaggio apre sempre «Partita», qualunque pagina si fosse vista prima: è la strada per salvare e per tornare indietro
      if (section === 'settings') memory.keep('settings', { page: 'game' })
      show({ is: 'tablet', section })
      if (section === 'products') leaveNoOrders()
    },
    openManual(from) {
      // chi lo sta già leggendo resta dov'è
      if (state.open.is !== 'tablet' || state.open.section !== 'manual') go({ to: 'manual', at: entryFor(state.open, memory.now()) }, from)
    },
    toggleNotices() {
      if (state.open.is === 'notices') show({ is: 'nothing' })
      else openNotices()
    },
    toggleOpening() { show(state.open.is === 'opening' ? { is: 'nothing' } : { is: 'opening', show: 'now' }) },
    openNotices,
    showWeek(on) { set({ open: { is: 'notices', week: on } }) },
    saw({ id, since }) { seen.set(id, since) },
    goToNotice({ id, since, goTo }, from) {
      const goal = goalOf(goTo)
      if (!goal) return
      seen.set(id, since)
      go(goal, from)
    },
    go,
    back() {
      const last = way.at(-1)
      if (!last) return
      const { open, kept } = last
      if (open.is === 'tablet') memory.keep(open.section, kept[open.section])
      show(open, way.slice(0, -1))
    },
    take(model, price) {
      show({ is: 'placing', model, price, quote: null })
      quoted = rules.watch<BuildPage>({ page: 'build', of: model }, (page) => {
        if (state.open.is === 'placing' && page?.quote) set({ open: { ...state.open, quote: page.quote } })
      })
      world.hold({ model })
    },
    move({ id, model, number }) {
      show({ is: 'moving', what: { id, model, number } })
      world.hold({ model, moving: id })
    },
    buildWall(piece, price) {
      const { open } = state, before = open.is === 'walls' ? open : { placed: 0, spent: 0 }
      settle()
      quoted?.stop()
      // cambiando pezzo non si passa da `show`: la mano non resta vuota, e la barra rimane dov'è
      const next: Open = { is: 'walls', piece, price, quote: null, covers: null, placed: before.placed, spent: before.spent }
      if (open.is === 'walls') {
        ghost = null
        set({ open: next })
        write()
      } else show(next)
      quoted = rules.watch<BuildPage>({ page: 'build', of: piece }, (page) => {
        if (state.open.is === 'walls' && page?.wall) set({ open: { ...state.open, quote: page.wall } })
      })
      world.hold({ piece })
    },
    moveWall(piece, from) {
      show({ is: 'movingWall', piece, from })
      world.hold({ piece, moving: from })
    },
    paint(spots, first, from) {
      const open: Painting = { part: spots.some((spot) => 'floor' in spot) ? 'floor' : 'walls', whole: false, tint: lastTint ?? first, dropper: false, spots }
      show({ is: 'painting', ...open }, from === null ? [] : [...way, { name: from, open: state.open, kept: memory.now() }])
      showBrush(open)
    },
    brush: repaint,
    wipe: () => repaint({ spots: [] }),
    applyPaint(button) {
      const { open } = state
      if (open.is !== 'painting' || open.spots.length === 0) return
      const { spots, tint } = open
      rules.send({ do: 'paint', spots, tint }).then((reply) => {
        world.answer(reply)
        if (!reply.ok) return refuse(reply.why, button, true)
        // ciò che si è passato mentre rispondevano resta da applicare
        if (state.open.is === 'painting') repaint({ spots: state.open.spots.filter((spot) => !spots.includes(spot)) })
      }).catch(report)
    },
    previewRemoval(at) { world.preview(at && { remove: at }) },
    close() {
      settle()
      if (state.open.is === 'nothing') return false
      show({ is: 'nothing' })
      return true
    },
    turn() {
      settle()
      world.turn()
    },
    toggleWalls() {
      set({ wallsUp: state.outside || !state.wallsUp, outside: false })
      look()
    },
    toggleOutside() {
      set({ outside: !state.outside })
      look()
    },
    toggleGrid() {
      set({ grid: !state.grid })
      look()
    },
    flyTo,
    steer: (how) => world.steer(how),
    covered: cover,
    pause(on) {
      // il salto può essere già finito nelle regole e non ancora qui: un «riparti» premuto intanto varrebbe dopo (PA-84)
      if (state.skipping) return
      rules.send({ do: 'time.pause', on }).catch(report)
    },
    give(command, button, heard) {
      settle()
      rules.send(command).then((reply) => {
        if (!reply.ok) refuse(reply.why, button, true)
        heard?.(reply.ok)
      }).catch(report)
    },
    clicked(at) {
      if (clicked) clearTimeout(clicked.forget)
      clicked = { at, forget: setTimeout(() => { clicked = null }, DOUBLE.within) }
    },

    skipping(now, until) {
      // di solito è già aperta: il pulsante è lì
      if (state.open.is !== 'opening') show({ is: 'opening', show: 'now' })
      set({ skipping: { from: state.skipping?.from ?? now, now, until } })
    },
    skipped() {
      if (!state.skipping) return
      set({ skipping: null })
      show({ is: 'opening', show: 'skipped' })
    },

    newQuality() { if (state.slow) set({ slow: false }) },
    hear(event) {
      if (state.skipping && (event.is === 'pick' || event.is === 'walkTo')) return
      // sopra il negozio c'è il tablet: un clic che arriva adesso è cominciato prima che si aprisse, e non conta (SC-03)
      if (event.is === 'pick' && (state.open.is === 'tablet' || (clicked && Math.hypot(event.x - clicked.at.x, event.y - clicked.at.y) <= DOUBLE.near))) return
      if (event.is === 'walkTo' && state.open.is === 'tablet') return
      switch (event.is) {
        case 'over':
          pointed = event.about && event.thing && !isResting(event, event.thing, event.about) ? { is: 'thing', about: event.about, shelf: event.thing && 'furniture' in event.thing ? event.thing.shelf ?? null : null, at: event } : null
          return write()
        case 'held': {
          const { open } = state
          // un clic del pennello dove non si dipinge, come il pavimento di fuori: non c'è una sagoma, e il motivo si legge lì (SC-39)
          if (open.is === 'painting') return event.at === null && event.why ? refuse(event.why, event) : undefined
          const covers = event.at && 'side' in event.at ? { replaces: event.replaces, after: event.after } : null
          if (open.is === 'walls' && JSON.stringify(open.covers) !== JSON.stringify(covers)) set({ open: { ...open, covers } })
          ghost = event.at && holdsSomething(state.open) ? { is: 'ghost', why: event.why, at: event } : null
          return write()
        }
        case 'brush':
          if (state.open.is === 'painting') {
            settle()
            repaint({ spots: joined(state.open.spots, event.spots) })
          }
          return
        case 'tint':
          // preso il colore si torna al pennello
          return repaint({ tint: event.tint, dropper: false })
        case 'place':
          settle()
          return put(event)
        case 'pick': {
          const { thing } = event, of = subjectOf(thing)
          // un clic su ciò che non ha una scheda vale come uno sul negozio vuoto (SC-03)
          return show(of === null ? { is: 'nothing' } : { is: 'card', of, shelf: 'furniture' in thing ? thing.shelf ?? null : null })
        }
        case 'walkTo':
          settle()
          rules.send({ do: 'owner.go', to: event.cell }).then((reply) => { if (!reply.ok) refuse(reply.why, event) }).catch(report)
          return
        case 'slow': return set({ slow: true })
      }
    },
    end() {
      if (forget) clearTimeout(forget)
      if (clicked) clearTimeout(clicked.forget)
      if (rest) clearTimeout(rest.hide)
      quoted?.stop()
      watchers.clear()
      followers.clear()
    },
  }

  function look(): void { world.view({ floor: 0, walls: state.wallsUp ? 'high' : 'low', from: state.outside ? 'outside' : 'inside', grid: state.grid }) }
}

/** Ciò di cui è una scheda, come lo chiama il negozio 3D. */
export const thingOf = (of: Subject): Thing => (typeof of === 'number' ? { furniture: of } : typeof of === 'object' ? of : ONLY_ONES[of])
const ONLY_ONES = { dock: { dock: true }, truck: { truck: true }, owner: { owner: true }, sign: { sign: true } } as const satisfies Record<Extract<Subject, string>, Thing>
/** Di che cosa è la scheda che si apre cliccando lì; `null` se quella cosa non ne ha una. */
function subjectOf(thing: Thing): Subject | null {
  if ('furniture' in thing) return thing.furniture
  if ('person' in thing) return { person: thing.person }
  if ('wall' in thing) return { wall: thing.wall, side: thing.side }
  return 'dock' in thing ? 'dock' : 'truck' in thing ? 'truck' : 'owner' in thing ? 'owner' : 'sign' in thing ? 'sign' : null
}

export type InHand = Extract<Open, { is: 'placing' | 'moving' }>
/** Se in mano c'è un arredo: la sagoma segue il puntatore, e in basso c'è la barra della posa. */
export const isInHand = (open: Open): open is InHand => open.is === 'placing' || open.is === 'moving'
/** Se il puntatore ha in mano qualcosa: un arredo, un pezzo di muro, il pennello. */
export const holdsSomething = ({ is }: Open): boolean => is === 'placing' || is === 'moving' || is === 'walls' || is === 'movingWall' || is === 'painting'

/** Ciò che si è già passato, con il pezzo nuovo: la stessa parete non entra due volte. */
function joined(spots: readonly PaintSpot[], more: readonly PaintSpot[]): readonly PaintSpot[] {
  const known = new Set(spots.map((spot) => JSON.stringify(spot)))
  return [...spots, ...more.filter((spot) => !known.has(JSON.stringify(spot)))]
}

/** Se si leggono le stesse parole. Un motivo arriva ogni volta nuovo, anche quando è lo stesso. */
function sameWords(one: Beside | null, other: Beside | null): boolean {
  if (!one || !other) return one === other
  if (one.is === 'thing') return other.is === 'thing' && one.about === other.about && one.shelf === other.shelf
  if (one.is === 'refusal' && other.is === 'refusal' && one.above !== other.above) return false
  return other.is === one.is && JSON.stringify(one.why) === JSON.stringify(other.why)
}
