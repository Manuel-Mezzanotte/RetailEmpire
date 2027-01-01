// Una storia a caso di salvataggi, con il motore vero di src/save e il sito finto (docs/tecnica/salvataggi.md, 8): due computer, fino a tre
// finestre che si passano la partita, richieste e risposte che si perdono o arrivano minuti dopo, ore senza rete, schede chiuse di colpo,
// computer che dormono, slot eliminati qui e altrove, il disco pieno, il sito che torna alla copia della notte. Ogni finestra è un giocatore che fa cose a caso, e legge le
// domande solo dalla porta che usa anche la pagina. Il tempo è finto: dieci ore passano in un attimo.
//
// Danno: una copia sparisce da ogni posto, sito e browser, e il giocatore non l'ha vista e scelto di perderla. Delle copie dello slot 1
// basta che resti una che va avanti da lì; quelle fatte a mano contano una per una.
import { readSave, type SaveHeader, type SiteRefusal, type SlotNumber, type Uuid } from '@/shared/saves'
import type { SlotSummary } from '@/shared/slots'
import { createSavesClient, type Asking, type Choice, type Opening, type Room, type SavesClient, type SavesState, type SlotsView } from '@/save/client'
import type { Files } from '@/save/file'
import { MemoryDisk } from '@/save/memory-disk'
import { SavesProcess } from '@/save/process'
import type { Bytes } from '@/save/rows'
import type { Disk } from '@/save/shelf'
import type { Reply, SiteLink } from '@/save/site'
import { createFakeServer, VIA_ROMA } from '@/stand-in/server'

const SECOND = 1_000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE
const PLAYER = 'marta'
const SLOTS = [1, 2, 3] as const

export interface Weather {
  readonly hours: number
  /** Quanto spesso si perde una richiesta o una risposta, e quanto spesso ci mette minuti. */
  readonly lose: number
  readonly late: number
  /** Quando il sito torna alla copia della notte. `first`: a una notte prima di tutto; `keeping`: a un attimo prima di aver conservato una partita. */
  readonly night: 'never' | 'some' | 'first' | 'keeping'
  /** Quanto è probabile che per qualche ora il disco del sito sia pieno, e che il browser non riesca a scrivere. */
  readonly fullDisk: number
  readonly brokenBrowser: number
  /** Quanto è probabile che su un computer per qualche ora l'accesso sia finito, o che ci sia entrato un altro account (PA-122, PA-125). */
  readonly signedOut: number
  /** Quante volte in una storia un altro computer elimina uno slot. */
  readonly erases: number
}
const WEATHER: Weather = { hours: 10, lose: 0.06, late: 0.06, night: 'never', fullDisk: 0, brokenBrowser: 0, signedOut: 0, erases: 2 }

/** Le ventimila storie, per tempo che fa. */
export const KINDS: readonly { readonly what: string; readonly stories: number; readonly weather: Partial<Weather> }[] = [
  { what: 'giornate come le altre', stories: 6_000, weather: {} },
  { what: 'per qualche ora l’accesso è finito', stories: 2_000, weather: { signedOut: 1 } },
  { what: 'il sito torna alla copia della notte', stories: 2_000, weather: { night: 'some' } },
  { what: 'il sito torna a una notte in cui la partita non era ancora nata', stories: 2_000, weather: { night: 'first' } },
  { what: 'il sito torna indietro appena si conserva una partita', stories: 2_000, weather: { night: 'keeping' } },
  { what: 'per qualche ora il disco del sito è pieno', stories: 2_000, weather: { fullDisk: 1 } },
  { what: 'per qualche ora il browser non riesce a scrivere', stories: 2_000, weather: { brokenBrowser: 1 } },
  { what: 'tutto insieme, e tante eliminazioni', stories: 2_000, weather: { night: 'some', fullDisk: 1, brokenBrowser: 1, signedOut: 1, erases: 6 } },
]
export interface Outcome {
  readonly damages: readonly string[]
  readonly notes: Readonly<Record<string, number>>
}

interface Computer {
  readonly name: string
  readonly disk: MemoryDisk
  online: boolean
  asleep: number
  /** Il browser non riesce a scrivere. */
  broken: boolean
  /** Che cosa risponde il sito a chi non è più dentro. */
  out: 'AUTH_REQUIRED' | 'ACCOUNT_CHANGED' | null
}
interface Event { readonly at: number; readonly n: number; readonly run: () => void; readonly computer: Computer | null; dead: boolean }
/** Una copia dell'albero, in uno slot. */
interface Copy { readonly slot: SlotNumber; readonly snap: number }
/** Una partita aperta: `live` è la copia da cui va avanti ciò che si sta facendo adesso, `last` l'ultima già salvata nello slot 1. */
interface Playing { readonly play: number; readonly game: Uuid; live: number; last: number | null; dirty: boolean }

export class Story {
  now = 0
  readonly notes: Record<string, number> = {}
  readonly log: string[] = []
  private readonly site = createFakeServer().site
  private readonly computers: readonly Computer[] = ['A', 'B'].map((name) => ({ name, disk: new MemoryDisk(), online: true, asleep: 0, broken: false, out: null }))
  private readonly tabs: Tab[] = []
  private readonly damages: string[] = []
  private codes = 0
  /** Cresce ogni volta che il sito torna indietro: una risposta di prima non vale più. */
  private epoch = 0
  /** La giornata è finita: la rete è buona, e nessuno riapre più finestre a caso. */
  private over = false
  private backup = this.site.memory

  // l'albero delle copie: `parent[x]` è quella da cui x è andata avanti; la 0 è il negozio vuoto
  private readonly parent = [-1]
  private readonly snaps = new Map<Uuid, number>()
  private agreed: Copy[] = []
  /** Le partite conservate in un altro slot, in ordine: da lì in poi è quella la copia che conta. */
  private moved: (Copy & { readonly from: SlotNumber })[] = []
  private readonly erased = new Set<Uuid>()
  /** Le copie che il sito ha confermato, e quelle che poi ha perso tornando indietro: i browser le avevano già tolte, o lo faranno. */
  private arrived: Copy[] = []
  private lostAtNight: Copy[] = []

  private readonly weather: Weather

  constructor(seed: number, weather: Partial<Weather> = {}) {
    this.weather = { ...WEATHER, ...weather }
    this.dice = (seed * 2_654_435_761) >>> 0 || 1
    this.site.now = () => Date.UTC(2026, 11, 26) + this.now
    for (const computer of this.computers) this.watch(computer)
  }

  async run(): Promise<Outcome> {
    const { weather } = this, end = weather.hours * HOUR
    this.schedule(end)
    this.openTab(this.computers[0])
    this.after(this.between(MINUTE, 2 * HOUR), () => this.openTab(this.computers[1]))
    if (this.chance(0.5)) this.after(this.between(MINUTE, end / 2), () => this.openTab(this.computers[0]))
    await this.pass(end)
    await this.calm()
    return { damages: this.damages, notes: this.notes }
  }
  /** Alla fine tutto si aggiusta: rete buona, una finestra per computer, e a ogni domanda si risponde. Allora non deve aspettare più niente. */
  private async calm(): Promise<void> {
    this.over = true
    this.site.diskFull = false
    for (const tab of this.tabs) tab.die()
    for (const computer of this.computers) {
      Object.assign(computer, { online: true, asleep: 0, broken: false, out: null })
      const tab = this.openTab(computer, false)
      let done = false
      tab.tidy().then(() => { done = true }, (error: unknown) => this.damage(`una finestra tranquilla si è rotta: ${String(error)}`))
      await this.pass(this.now + 2 * HOUR)
      if (!done || computer.disk.rows.size > 0) this.damage(`computer ${computer.name}: ${computer.disk.rows.size} copie aspettano per sempre`)
      tab.die()
    }
  }

  // ---------------------------------------------------------------- la sorte e il tempo

  private dice: number
  random(): number {
    this.dice = (this.dice + 0x6d2b79f5) | 0
    let t = Math.imul(this.dice ^ (this.dice >>> 15), 1 | this.dice)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
  chance(part: number): boolean { return this.random() < part }
  between(from: number, to: number): number { return from + this.random() * (to - from) }
  one<Thing>(things: readonly Thing[]): Thing { return things[Math.floor(this.random() * things.length)] }
  uuid(): Uuid { return `00000000-0000-4000-8000-${String(++this.codes).padStart(12, '0')}` }
  note(what: string): void { this.notes[what] = (this.notes[what] ?? 0) + 1 }
  say(what: string): void { this.log.push(`${(this.now / MINUTE).toFixed(2).padStart(8)}  ${what}`) }

  private readonly events: Event[] = []
  private order = 0
  /** Fra `time` millisecondi. Su un computer che dorme si aspetta che si svegli. */
  after(time: number, run: () => void, computer: Computer | null = null): () => void {
    const event: Event = { at: this.now + time, n: this.order++, run, computer, dead: false }
    this.push(event)
    return () => { event.dead = true }
  }
  private push(event: Event): void {
    const heap = this.events
    let i = heap.push(event) - 1
    for (let up = (i - 1) >> 1; i > 0 && before(heap[i], heap[up]); i = up, up = (i - 1) >> 1) [heap[i], heap[up]] = [heap[up], heap[i]]
  }
  private pop(): Event {
    const heap = this.events, top = heap[0], last = heap.pop() as Event
    if (heap.length === 0) return top
    heap[0] = last
    for (let i = 0; ;) {
      const left = 2 * i + 1, right = left + 1
      let least = i
      if (left < heap.length && before(heap[left], heap[least])) least = left
      if (right < heap.length && before(heap[right], heap[least])) least = right
      if (least === i) return top;
      [heap[i], heap[least]] = [heap[least], heap[i]]
      i = least
    }
  }
  private async pass(until: number): Promise<void> {
    while (this.events.length > 0 && this.events[0].at <= until) {
      const event = this.pop(), { computer, run } = event
      if (event.dead) continue
      if (computer && event.at < computer.asleep) {
        this.push({ ...event, at: computer.asleep + this.random() * SECOND })
        continue
      }
      this.now = event.at
      run()
      // si lascia finire tutto ciò che non aspetta il tempo; `nextTick` e non `setImmediate`, che ogni volta torna dal sistema e costa il doppio
      await new Promise<void>((next) => { process.nextTick(next) })
    }
    this.now = until
  }

  // ---------------------------------------------------------------- il mondo intorno

  private schedule(end: number): void {
    const { night, fullDisk, brokenBrowser, signedOut, erases } = this.weather
    for (const computer of this.computers) {
      const toggle = (): void => {
        if (this.over) return
        computer.online = !computer.online
        this.after(computer.online ? this.between(5 * MINUTE, 5 * HOUR) : this.chance(0.5) ? this.between(2 * SECOND, 3 * MINUTE) : this.between(3 * MINUTE, 3 * HOUR), toggle)
        if (computer.online) for (const tab of this.tabs) if (tab.alive && tab.computer === computer) tab.online()
      }
      const sleep = (): void => {
        if (this.over) return
        computer.asleep = this.now + this.between(3 * MINUTE, 5 * HOUR)
        this.after(computer.asleep - this.now + this.between(20 * MINUTE, 5 * HOUR), sleep)
      }
      this.after(this.between(5 * MINUTE, 4 * HOUR), toggle)
      this.after(this.between(30 * MINUTE, 8 * HOUR), sleep)
      if (this.chance(brokenBrowser)) {
        const from = this.between(0, end)
        this.after(from, () => { computer.broken = true })
        this.after(from + this.between(MINUTE, 3 * HOUR), () => { computer.broken = false })
      }
      if (signedOut > 0 && this.chance(signedOut)) {
        const from = this.between(0, end)
        this.after(from, () => { computer.out = this.one(['AUTH_REQUIRED', 'ACCOUNT_CHANGED'] as const); this.note('accesso finito') })
        // rientrando dalla partita la pagina riprova subito; da un'altra scheda, qui lo si scopre con il segnale dopo
        this.after(from + this.between(MINUTE, 3 * HOUR), () => {
          computer.out = null
          if (this.chance(0.5)) for (const tab of this.tabs) if (tab.alive && tab.computer === computer) tab.online()
        })
      }
    }
    if (this.chance(fullDisk)) {
      const from = this.between(0.1, 0.8) * end
      this.after(from, () => { this.site.diskFull = true })
      this.after(from + this.between(5 * MINUTE, 4 * HOUR), () => { this.site.diskFull = false })
    }
    for (let i = 0; i < erases; i++) this.after(this.between(0, end), () => this.eraseElsewhere(this.one(SLOTS)))
    if (night === 'some' || night === 'first') {
      const when = this.between(0.3, 0.95) * end
      this.after(night === 'first' ? 0 : this.between(0, when), () => { this.backup = this.site.memory })
      this.after(when, () => this.goBack())
    }
  }
  /** Un altro computer elimina uno slot: ha visto ciò che c'è sul sito, e solo quello. */
  private eraseElsewhere(slot: SlotNumber): void {
    const saw = this.site.copyIn(slot)?.shown.save ?? null
    if (saw === null) return
    this.agree(slot, saw)
    this.erased.add(saw)
    this.say(`slot ${slot} eliminato altrove: copia ${this.snapOf(saw)}`)
    this.note('eliminato')
    this.onSite(() => this.site.erase(slot, { erase: this.uuid(), saw, copies: [] }))
  }
  private goBack(): void {
    this.say('IL SITO TORNA ALLA COPIA DELLA NOTTE')
    this.note('notte')
    this.epoch += 1
    this.site.memory = this.backup
    for (const one of this.arrived.reverse()) if (!this.lostAtNight.some(({ slot, snap }) => slot === one.slot && this.holds(slot, snap, one.snap))) this.lostAtNight.push(one)
    this.erased.clear()
  }

  // ---------------------------------------------------------------- le copie, e chi si perde

  /** Una copia nuova, che va avanti da `from`. */
  grow(from: number): number { return this.parent.push(from) - 1 }
  private covers(newer: number, older: number): boolean {
    for (let snap = newer; snap >= older; snap = this.parent[snap]) if (snap === older) return true
    return false
  }
  snapOf(save: Uuid): number {
    const snap = this.snaps.get(save)
    if (snap === undefined) throw new Error(`la storia non conosce la copia ${save}`)
    return snap
  }
  named(save: Uuid, snap: number): number {
    this.snaps.set(save, snap)
    return snap
  }
  private know(save: Uuid, file: Bytes): number { return this.named(save, read(file).snap) }
  agree(slot: SlotNumber, save: Uuid): object {
    const one = { slot, snap: this.snapOf(save) }
    this.agreed.push(one)
    return one
  }
  /** «Conservala nello slot 2»: chi poi rinuncia a quella copia rinuncia anche a quella da cui viene. */
  move(from: SlotNumber, slot: SlotNumber, save: Uuid): object {
    const one = { from, slot, snap: this.snapOf(save) }
    this.moved.push(one)
    return one
  }
  /** Lo stesso, per una copia di cui si sa solo a che punto è. */
  moveSnap(from: SlotNumber, slot: SlotNumber, snap: number): object {
    const one = { from, slot, snap }
    this.moved.push(one)
    return one
  }
  agreeSnap(slot: SlotNumber, snap: number): object {
    const one = { slot, snap }
    this.agreed.push(one)
    return one
  }
  /** Eliminate, e il sito l'ha detto: non devono tornare. */
  erasedHere(saves: readonly Uuid[]): void { for (const save of saves) this.erased.add(save) }
  /** Il posto è passato a una finestra: le altre dello stesso browser lo sentono subito. */
  took(by: Tab): void { for (const tab of this.tabs) if (tab !== by && tab.alive && tab.computer === by.computer) this.after(this.between(1, 20), () => tab.online(), tab.computer) }
  /** La pagina che se ne va lo dice al sito, e di solito arriva. */
  goodbye(code: Uuid, computer: Computer): void { if (this.chance(0.7)) this.after(this.between(40, 1_500), () => { if (!computer.out) this.site.leave(code) }) }
  /** La conferma si è rifatta, o non si è fatto niente: ciò che si era visto non vale come accettato. */
  unagree(them: readonly object[]): void {
    this.agreed = this.agreed.filter((one) => !them.includes(one))
    this.moved = this.moved.filter((one) => !them.includes(one))
  }
  /** Se in `there` c'è anche `snap`: nello slot 1 la partita va avanti, le copie fatte a mano contano una per una. */
  private holds(slot: SlotNumber, there: number, snap: number): boolean { return slot === 1 ? this.covers(there, snap) : there === snap }
  /** Se fra queste c'è quella copia, o una che va avanti da lì. Se il giocatore l'ha conservata in un altro slot, vale quella di là. */
  private among(them: readonly Copy[], slot: SlotNumber, snap: number, since = 0): boolean {
    return them.some((one) => one.slot === slot && this.holds(slot, one.snap, snap))
      || this.moved.some((one, at) => at >= since && one.from === slot && this.holds(slot, one.snap, snap) && this.among(them, one.slot, one.snap, at + 1))
  }

  /** Il gioco ha detto «Salvato»: ogni copia fatta da quella finestra dev'essere arrivata, da sola o dentro una che va avanti da lì (PA-103). */
  saidSaved(name: string, copies: readonly Copy[]): void {
    for (const { slot, snap } of copies) {
      if (this.among([...this.arrived, ...this.lostAtNight, ...this.agreed], slot, snap)) continue
      this.damage(`la finestra ${name} dice «Salvato», e il sito non ha confermato la copia ${snap} dello slot ${slot}`)
    }
  }
  damage(what: string): void {
    this.damages.push(`${(this.now / MINUTE).toFixed(1)} min: ${what}`)
    this.say(`*** DANNO ${what}`)
  }
  private gone(slot: SlotNumber, snap: number, how: string): void {
    const saves = [...SLOTS.flatMap((number) => this.site.copyIn(number)?.shown.save ?? []), ...this.computers.flatMap(({ disk }) => [...disk.rows.keys()])]
    if (saves.some((save) => this.holds(slot, this.snapOf(save), snap))) return
    // il giocatore l'ha lasciata perdere; oppure era arrivata, e il sito l'ha persa tornando indietro
    if (this.among([...this.agreed, ...this.lostAtNight], slot, snap)) return
    this.damage(`${how}, slot ${slot}, copia ${snap}`)
  }

  /** Tutto ciò che il sito fa passa di qui: si guarda che cosa c'era prima. */
  private onSite<Answer>(work: () => Answer): Answer {
    const before = SLOTS.map((slot) => this.site.copyIn(slot)), answer = work()
    for (const slot of SLOTS) {
      const was = before[slot - 1], is = this.site.copyIn(slot)
      if (was === is) continue
      if (is) {
        const snap = this.know(is.shown.save, is.file)
        // ce l'ha di nuovo: se da qui sparisce, è un danno
        this.lostAtNight = this.lostAtNight.filter((one) => one.slot !== slot || !this.holds(slot, snap, one.snap))
      }
      if (is && this.erased.has(is.shown.save)) this.damage(`è tornata una copia eliminata, slot ${slot}, copia ${this.snapOf(is.shown.save)}`)
      if (was) this.gone(slot, this.snapOf(was.shown.save), 'sostituita sul sito')
    }
    return answer
  }

  /** Il browser di un computer: ci mette qualche millesimo, a volte non riesce, e si guarda che cosa se ne va. */
  private watch({ disk, name }: Computer): void {
    const edit = disk.edit
    disk.edit = async (player, change) => {
      const before = new Map(disk.rows)
      await edit(player, change)
      for (const [save, { slot }] of disk.rows) if (!before.has(save)) this.say(`browser ${name}: aspetta la copia ${this.know(save, disk.files.get(save)?.file as Bytes)} per lo slot ${slot}`)
      for (const [save, { slot }] of before) if (!disk.rows.has(save)) this.gone(slot, this.snapOf(save), `via dal browser ${name}`)
    }
  }
  /** Lo stesso browser visto da una finestra: ciò che stava scrivendo quando è morta non si scrive. */
  diskFor(tab: Tab): Disk {
    const { computer } = tab, { disk } = computer
    return {
      file: disk.file,
      setLast: disk.setLast,
      enter: disk.enter,
      wipe: disk.wipe,
      edit: async (player, change) => {
        if (this.chance(0.25)) await tab.wait(this.between(1, 40))
        if (!computer.broken) return disk.edit(player, change)
        const { files } = change([...disk.rows.values()].filter((row) => row.player === player))
        for (const { save, file } of files) this.know(save, file)
        throw new Error('il browser non scrive')
      },
    }
  }

  // ---------------------------------------------------------------- la rete

  link(tab: Tab): SiteLink {
    const lost = (): boolean => !this.over && this.chance(this.weather.lose)
    const travel = (): number => (!this.over && this.chance(this.weather.late) ? this.between(5 * SECOND, 6 * MINUTE) : this.between(40, 1_500))
    const ask = <Answer extends object>(work: () => Answer | SiteRefusal, stop?: AbortSignal, saving?: Copy): Promise<Reply<Answer>> => new Promise((resolve) => {
      const { computer } = tab
      let late = (): void => {}
      const give = (reply: Reply<Answer>): void => {
        late()
        if (tab.alive) resolve(reply)
      }
      if (!computer.online) { this.after(200, () => give({ is: 'silence' }), computer); return }
      late = this.after(MINUTE, () => give({ is: 'silence' }), computer)
      stop?.addEventListener('abort', () => give({ is: 'silence' }), { once: true })
      if (lost()) return
      this.after(travel(), () => {
        const answer = computer.out ? { code: computer.out } : this.onSite(work), { epoch } = this
        if (lost()) return
        this.after(travel(), () => {
          if (!computer.online || epoch !== this.epoch) return
          if (!('code' in answer) && saving) this.arrived.push(saving)
          give('code' in answer ? { is: 'no', no: answer, wait: answer.code === 'DISK_FULL' ? 60 : null } : { is: 'yes', answer })
        }, computer)
      })
    })
    return {
      list: (stop) => ask(() => this.site.list(), stop),
      game: (slot, stop) => ask<{ readonly save: Uuid; readonly file: Bytes }>(() => {
        const copy = this.site.copyIn(slot)
        return copy ? { save: copy.shown.save, file: copy.file.slice() } : { code: 'NOT_FOUND' }
      }, stop),
      picture: () => Promise.resolve({ is: 'no', no: { code: 'NOT_FOUND' }, wait: null }),
      put: (slot, envelope) => {
        const { header, picture, file } = readSave(envelope), head = header as SaveHeader
        this.note('invii')
        return ask(() => {
          const answer = this.site.put(slot, head, picture, file)
          this.say(`   sito, slot ${slot}: copia ${read(file).snap} da ${tab.name} → ${JSON.stringify('code' in answer ? answer.code : 'sì')}`)
          return answer
        }, undefined, { slot, snap: read(file).snap })
      },
      copy: (request, stop) => ask(() => {
        const before = this.site.memory, answer = this.site.copy(request)
        if (this.weather.night === 'keeping' && this.epoch === 0 && this.chance(0.5)) {
          this.backup = before
          this.after(this.between(0, 5 * SECOND), () => { if (this.epoch === 0) this.goBack() })
        }
        return answer
      }, stop),
      erase: (slot, request, stop) => ask(() => {
        const answer = this.site.erase(slot, request)
        this.say(`   sito, slot ${slot} eliminato da ${tab.name} → ${JSON.stringify('code' in answer ? answer.code : 'sì')}`)
        return answer
      }, stop),
      play: (request) => ask(() => this.site.play(request)),
      leave: (window) => ask<object>(() => {
        this.site.leave(window)
        return {}
      }),
    }
  }

  // ---------------------------------------------------------------- le finestre

  private openTab(computer: Computer, wandering = true): Tab {
    const tab = new Tab(this, computer, `${computer.name}${this.tabs.length + 1}`)
    this.tabs.push(tab)
    if (wandering) tab.wander().catch((error: unknown) => this.damage(`la finestra ${tab.name} si è rotta: ${error instanceof Error ? error.stack : String(error)}`))
    return tab
  }
  /** Chi chiude una finestra prima o poi ne riapre una: quasi sempre, se era l'ultima. */
  closed(): void {
    if (this.tabs.some(({ alive }) => alive) && !this.chance(0.6)) return
    this.after(this.between(5 * SECOND, 40 * MINUTE), () => { if (!this.over && this.tabs.filter(({ alive }) => alive).length < 3) this.openTab(this.one(this.computers)) })
  }
  openWindows(computer: Computer): ReadonlySet<Uuid> { return new Set(this.tabs.flatMap((tab) => (tab.alive && tab.computer === computer ? tab.code : []))) }
}

/** Una finestra, e chi ci gioca. */
class Tab {
  alive = true
  readonly code: Uuid
  readonly saves: SavesClient
  private work: SavesProcess | null = null
  private view: SlotsView = { slots: [null, null, null], last: null, known: false, waiting: [], asking: [], onSite: [null, null, null], here: [] }
  private state: SavesState = { word: 'saved', savedAt: null, failing: false, elsewhere: false, access: 'in', build: null }
  /** Le copie della partita aperta, dall'ultima volta che si è letto «Salvato». */
  private made: Copy[] = []

  constructor(private readonly story: Story, readonly computer: Computer, readonly name: string) {
    const code = this.code = story.uuid()
    story.say(`finestra ${name} aperta`)
    this.saves = createSavesClient(PLAYER, (news) => {
      if (news.kind === 'slots') this.view = news.view
      else this.state = news.state
      if (this.state.word === 'saved') story.saidSaved(name, this.made.splice(0))
    }, (hear) => {
      const work = this.work = new SavesProcess({
        player: PLAYER, window: code, disk: story.diskFor(this), site: story.link(this), files, windows: () => Promise.resolve(story.openWindows(computer)),
        now: () => story.now, after: (time, run) => story.after(time, () => { if (this.alive) run() }, computer), uuid: () => story.uuid(), post: (message) => { if (this.alive) hear(message) }, took: () => story.took(this),
        report: (error) => { if (!expected.test(String(error))) story.damage(`un errore che non doveva esserci: ${String(error)}`) },
      })
      return { post: (message) => { if (message.kind !== 'start') work.hear(message) }, close: () => work.end() }
    })
  }
  die(): void {
    if (!this.alive) return
    this.story.say(`finestra ${this.name} chiusa`)
    this.alive = false
    this.work?.end()
    this.story.goodbye(this.code, this.computer)
  }

  /** Il browser dice che è tornata la rete: al processo dei salvataggi arriva da solo. */
  online(): void { this.work?.hear({ kind: 'online' }) }

  /** Il tempo di questa finestra. Se intanto muore non si va più avanti. */
  wait(time: number): Promise<void> { return new Promise((next) => { this.story.after(time, () => { if (this.alive) next() }, this.computer) }) }
  /** Come la pagina: dopo dieci secondi veri smette di aspettare (SC-12). Anche qui, se intanto muore non si va più avanti. */
  private async ask<Answer>(question: (stop: AbortSignal) => Promise<Answer>): Promise<Answer | null> {
    const stop = new AbortController(), cancel = this.story.after(10 * SECOND, () => { if (this.alive) stop.abort(new Error('basta aspettare')) }, this.computer)
    try {
      return await question(stop.signal)
    } catch (error) {
      if (!expected.test(String(error))) throw error
      this.story.note('senza risposta')
      return null
    } finally { cancel() }
  }

  async wander(): Promise<void> {
    const { story } = this
    while (this.alive) {
      if (!(await this.ask((stop) => this.saves.look(stop)))) { await this.wait(story.between(5 * SECOND, 5 * MINUTE)); continue }
      await this.wait(story.between(SECOND, 2 * MINUTE))
      await this.decide()
      const pick = story.random()
      if (pick < 0.05) { this.die(); story.closed(); return }
      if (pick < 0.1) { await this.wait(story.between(MINUTE, 30 * MINUTE)); continue }
      if (pick > 0.97) { await this.erase(story.one(SLOTS)); continue }
      const { last } = this.view, opened = await this.open(pick < 0.22 ? 'new' : pick < 0.75 && last ? last : story.one(SLOTS))
      if (opened) await this.play(opened)
    }
  }
  /** Rimette tutto in ordine, senza giocare: finché resta una copia che aspetta si risponde alle domande. */
  async tidy(): Promise<void> {
    for (let i = 0; i < 40; i++) {
      await this.ask((stop) => this.saves.look(stop))
      await this.wait(30 * SECOND)
      if (this.computer.disk.rows.size === 0) return
      await this.decide()
      await this.wait(30 * SECOND)
    }
  }

  // ---------------------------------------------------------------- le domande

  /** «Nuova partita» o «Carica»: che cosa si fa della partita dello slot 1 (PA-29, PA-97). Null con «Annulla». */
  private async room(coming: { readonly slot: SlotNumber; readonly save: Uuid; readonly base: Uuid | null } | null): Promise<{ readonly room: Room | null; readonly lost: readonly object[]; readonly kept: readonly object[] } | null> {
    const { story, view } = this, [there] = view.slots
    if (!there || (coming && (there.save === coming.base || there.save === coming.save))) return { room: null, lost: [], kept: [] }
    await this.wait(story.between(2 * SECOND, MINUTE))
    const pick = story.random()
    if (pick < 0.15) return null
    if (pick < 0.5) return { room: { saw: there.save, keepIn: null }, lost: [story.agree(1, there.save)], kept: [] }
    const slot = coming ? (coming.slot === 2 ? 3 : 2) : story.one([2, 3] as const), gone = view.slots[slot - 1]
    return { room: { saw: there.save, keepIn: { slot, saw: gone?.save ?? null } }, lost: [], kept: [story.move(1, slot, there.save), ...(gone ? [story.agree(slot, gone.save)] : [])] }
  }

  private async open(which: SlotNumber | 'new'): Promise<Playing | null> {
    const { story, saves } = this
    let take = false
    for (let i = 0; i < 5; i++) {
      const copy = which === 'new' ? null : this.view.slots[which - 1]
      if (which !== 'new' && !copy) return null
      const room = which === 1 ? { room: null, lost: [], kept: [] } : await this.room(copy && which !== 'new' ? { ...copy, slot: which } : null)
      if (!room) return null
      const game = story.uuid()
      const opening = await this.ask((stop): Promise<Opening> => (which === 'new' || !copy ? saves.begin(game, room.room, stop, take) : saves.open(which, copy.save, room.room, stop, take)))
      story.note(which === 'new' ? 'nuova partita' : `carica lo slot ${which}`)
      if (opening?.is === 'ready') {
        story.say(`finestra ${this.name} apre ${which === 'new' ? 'una partita nuova' : `lo slot ${which}`}`)
        if (room.kept.length > 0) story.note(room.kept.length > 1 ? 'conservata in uno slot pieno' : 'conservata')
        const from = opening.saved ? read(opening.saved) : { game, snap: 0 }, playing: Playing = { play: opening.play, game: from.game, live: from.snap, last: which === 1 ? from.snap : null, dirty: which === 'new' }
        this.made = []
        // appena aperta: una partita nuova, o una copia di uno slot manuale, si salva subito nello slot 1
        if (which !== 1) await this.copy(playing)
        return playing
      }
      story.unagree(room.lost)
      if (opening) story.note(opening.is)
      if (opening?.is === 'elsewhere') {
        // PA-106: «Continua qui», o «Annulla»
        story.unagree(room.kept)
        await this.wait(story.between(SECOND, 2 * MINUTE))
        if (story.chance(0.25)) return null
        take = true
        continue
      }
      // una copia fra slot chiesta e rimasta senza risposta può essersi fatta, o farsi fra un minuto: ciò che lì si perde era già accettato
      if (opening?.is !== 'changed') return null
      story.unagree(room.kept)
      await this.wait(story.between(SECOND, 10 * SECOND))
    }
    return null
  }

  /** La partita è passata a un'altra finestra: la copia è quella di adesso, e il giocatore sceglie (PA-107). Null se si torna al menu. */
  private async movedAway(playing: Playing): Promise<Playing | null | 'again'> {
    const { story, saves } = this
    await this.copy(playing)
    await this.wait(story.between(SECOND, 10 * MINUTE))
    if (story.chance(0.55)) {
      const yes = story.agreeSnap(1, playing.live), opening = await this.ask((stop) => saves.resume(playing.play, stop))
      story.note(`riprendila qui: ${opening?.is ?? 'senza risposta'}`)
      if (opening?.is === 'ready' && opening.saved) {
        const { game, snap } = read(opening.saved)
        story.say(`finestra ${this.name} riprende la partita dal sito: copia ${snap}`)
        this.made = []
        return { play: opening.play, game, live: snap, last: snap, dirty: false }
      }
      if (opening) story.unagree([yes])
      return opening?.is === 'changed' ? null : 'again'
    }
    await this.ask((stop) => saves.look(stop))
    const slot = story.one([2, 3] as const), gone = this.view.slots[slot - 1], yes = [story.moveSnap(1, slot, playing.live), ...(gone ? [story.agree(slot, gone.save)] : [])]
    const kept = await this.copy(playing, { slot, saw: gone?.save ?? null, moves: true })
    story.note(kept ? 'conserva questa copia' : 'conferma rifatta')
    if (kept) return null
    story.unagree(yes)
    return 'again'
  }
  /** «Elimina» (PA-98): tutto ciò che si vede di quello slot, e solo quello. */
  private async erase(slot: SlotNumber, playing: Playing | null = null): Promise<void> {
    const { story, view } = this, saw = view.onSite[slot - 1]?.save ?? null, copies = view.here.flatMap((one) => (one.slot === slot ? one.copy.save : []))
    if (saw === null && copies.length === 0) return
    await this.wait(story.between(SECOND, MINUTE))
    const yes = [...(saw === null ? [] : [saw]), ...copies].map((save) => story.agree(slot, save)), erased = await this.ask((stop) => this.saves.erase({ slot, saw, copies }, stop))
    story.note(`elimina: ${erased ?? 'senza risposta'}`)
    if (erased === 'changed') story.unagree(yes)
    if (erased !== 'done') return
    story.erasedHere([...(saw === null ? [] : [saw]), ...copies])
    if (slot === 1 && playing) playing.last = null
  }

  /** Le copie che non possono partire da sole. Dice se fra queste c'era quella della partita aperta, e che cosa se n'è fatto. */
  private async decide(): Promise<'reopen' | 'menu' | null> {
    const { story } = this
    let then: 'reopen' | 'menu' | null = null
    for (const asked of this.view.asking) {
      await this.wait(story.between(3 * SECOND, 3 * MINUTE))
      const done = await this.choose(asked)
      if (done && asked.slot === 1) then = done
    }
    return then
  }
  private async choose({ slot, copy, there, lost }: Asking): Promise<'reopen' | 'menu' | null> {
    const { story } = this, pick = story.random(), saw = there?.save ?? null
    story.note(there ? 'due copie' : 'rimetterla lì?')
    const kept = story.one([2, 3] as const), gone = lost[kept]
    const choice: Choice = pick < 0.4 ? 'drop' : there ? { keepIn: { slot: kept, saw: gone?.save ?? null } } : 'back'
    const yes = choice === 'drop' ? [story.agree(slot, copy.save)] : choice === 'back' ? [] : [story.move(slot, kept, copy.save), ...(gone ? [story.agree(kept, gone.save)] : [])]
    if ((await this.saves.choose(copy.save, saw, choice)) === 'done') {
      if (typeof choice === 'object') this.madeIn(kept, story.snapOf(copy.save))
      return there ? 'reopen' : choice === 'drop' ? 'menu' : null
    }
    story.note('domanda rifatta')
    story.unagree(yes)
    return null
  }

  // ---------------------------------------------------------------- giocare

  private async copy(playing: Playing, byHand?: { readonly slot: SlotNumber; readonly saw: Uuid | null; readonly moves?: true }): Promise<boolean> {
    if (playing.dirty) Object.assign(playing, { live: this.story.grow(playing.live), dirty: false })
    const { play, game, live } = playing
    const kept = await this.saves.copy(play, { bytes: write(game, live), summary: SUMMARY, picture: null }, byHand && { ...byHand, name: null })
    if (kept !== 'kept') return false
    const slot = byHand?.slot ?? 1
    if (slot !== 1 || playing.last !== live) this.made.push({ slot, snap: live })
    if (slot === 1) playing.last = live
    else this.madeIn(slot, live)
    return true
  }
  /** In uno slot manuale è appena nata una copia. Se il browser non scrive, il suo codice lo sa solo questa finestra. */
  private madeIn(slot: SlotNumber, snap: number): void {
    const made = this.view.slots[slot - 1]
    if (made) this.story.named(made.save, snap)
  }
  private async byHand(playing: Playing): Promise<void> {
    const { story } = this, slot = story.one([1, 2, 2, 3, 3] as const)
    await this.ask((stop) => this.saves.look(stop))
    const there = this.view.slots[slot - 1]
    if (!this.view.known && !there) return
    // la domanda può restare aperta a lungo, e intanto gli slot si rileggono
    const long = story.chance(0.2)
    await this.wait(long ? story.between(MINUTE, 10 * MINUTE) : story.between(2 * SECOND, 40 * SECOND))
    if (long) await this.ask((stop) => this.saves.look(stop))
    const yes = there && slot !== 1 ? [story.agree(slot, there.save)] : []
    story.note('salva qui')
    if (await this.copy(playing, { slot, saw: there?.save ?? null })) return
    story.note('conferma rifatta')
    story.unagree(yes)
  }

  private async play(first: Playing): Promise<void> {
    const { story, saves } = this, until = story.now + story.between(MINUTE, 90 * MINUTE)
    let playing = first, next = story.now + 2 * MINUTE
    const leave = (): void => saves.leave(playing.play)
    while (story.now < until) {
      await this.wait(story.between(10 * SECOND, 3 * MINUTE))
      if (story.chance(0.8)) playing.dirty = true
      if (story.now >= next) { await this.copy(playing); next = story.now + 2 * MINUTE }
      if (this.state.elsewhere) {
        const other = await this.movedAway(playing)
        if (other === 'again') continue
        leave()
        if (!other) return
        playing = other
      }
      const then = await this.decide(), pick = story.random()
      if (then === 'menu') return leave()
      // PA-108: se era la partita aperta, si riapre subito quella del sito
      const slot = then === 'reopen' ? 1 : pick < 0.02 ? story.one(SLOTS) : null
      if (slot) {
        if (slot !== 1) await this.copy(playing)
        const other = await this.open(slot)
        if (!other && then !== 'reopen') continue
        leave()
        if (!other) return
        playing = other
      } else if (pick < 0.05) await this.byHand(playing)
      else if (pick > 0.995) await this.erase(story.one(SLOTS), playing)
      else if (pick < 0.08) await this.copy(playing)                    // la pagina si nasconde
      else if (pick < 0.1) {                                           // la scheda si chiude di colpo, magari mentre fa la copia
        if (story.chance(0.5)) this.copy(playing).catch((error: unknown) => { throw error })
        story.note('chiusa di colpo')
        this.die()
        return story.closed()
      }
    }
    // «Esci»: salva e aspetta il sito, ma non per sempre (PA-99, PA-100). Se la risposta è sì, il sito ha tutto
    await this.copy(playing)
    const all = await this.ask((stop) => saves.send(stop))
    if (all) story.saidSaved(this.name, this.made)
    story.note(all ? 'uscita' : 'esci lo stesso')
    leave()
  }
}

/** Gli errori che in una storia sono normali: il resto è un difetto. */
const expected = /il sito non |il browser non |basta aspettare/
const before = (a: Event, b: Event): boolean => a.at < b.at || (a.at === b.at && a.n < b.n)
const SUMMARY: SlotSummary = VIA_ROMA

const write = (game: Uuid, snap: number): Bytes => new TextEncoder().encode(JSON.stringify({ game, snap, page: {} }))
const read = (file: Bytes): { readonly game: Uuid; readonly snap: number } => JSON.parse(Buffer.from(file).toString()) as { game: Uuid; snap: number }
/** Comprimere non c'entra con chi perde che cosa, e ventimila volte costerebbe troppo: qui il file è il suo testo. */
const files: Files = { pack: (text) => Promise.resolve(text), open: (file) => Promise.resolve(file.slice()), print: (text) => Promise.resolve(String(read(text).snap)) }

