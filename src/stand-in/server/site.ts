// Il sito finto, senza la rete: tre slot e la finestra che gioca, nella memoria di chi lo crea. Fa ciò che dice
// docs/tecnica/salvataggi.md, 4 e 6, nello stesso ordine. Chi ci parla come con una `fetch` usa ./fetch.ts.
import type {
  CopyRequest, EraseRequest, PlayAnswer, PlayRequest, SaveAnswer, SaveHeader, SiteRefusal, SlotNumber, SlotsAnswer, StoredSave, Uuid,
} from '../../shared/saves'

type Bytes = Uint8Array<ArrayBuffer>
/** Quanti codici e quante partite ricorda uno slot, e per quanti millisecondi una finestra zitta conta ancora come aperta (PA-105). */
const CODES = 100, GAMES = 20, SILENT = 120_000

export interface Copy {
  readonly shown: StoredSave
  readonly picture: Bytes | null
  readonly file: Bytes
}
interface Slot {
  readonly copy: Copy | null
  readonly past: readonly Uuid[]     // i codici accettati o eliminati, dal più nuovo; quello di adesso è fra loro
  readonly games: readonly Uuid[]    // le partite passate di qui, dalla più nuova
}
/** Tutto ciò che il sito sa. Non cambia mai sul posto: chi se ne tiene uno ha la copia della notte, e può rimetterla. */
export interface SiteMemory {
  readonly slots: Readonly<Record<SlotNumber, Slot>>
  readonly playing: { readonly window: Uuid; readonly seenAt: number } | null
}
const EMPTY: Slot = { copy: null, past: [], games: [] }

const saveIn = ({ copy }: Slot): Uuid | null => copy?.shown.save ?? null
const done = (slot: Slot): SaveAnswer => ({ now: saveIn(slot), savedAt: slot.copy?.shown.savedAt ?? null })

export class Site {
  memory: SiteMemory = { slots: { 1: EMPTY, 2: EMPTY, 3: EMPTY }, playing: null }
  /** Il disco è quasi pieno (PA-126): non si salva e non si copia più. */
  diskFull = false
  /** La versione del gioco che il sito sta servendo, e il `format` più alto che conosce. */
  build = 'stand-in'
  format = Infinity
  /** L'orologio del sito, in millisecondi veri. */
  now = (): number => Date.now()

  list(): SlotsAnswer {
    const { 1: first, 2: second, 3: third } = this.memory.slots
    return { slots: [first.copy?.shown ?? null, second.copy?.shown ?? null, third.copy?.shown ?? null] }
  }
  copyIn(number: SlotNumber): Copy | null { return this.memory.slots[number].copy }

  put(number: SlotNumber, header: SaveHeader, picture: Bytes | null, file: Bytes): SaveAnswer | SiteRefusal {
    const { save, after, base, kept, game, window, name, summary } = header, slot = this.memory.slots[number]
    if (summary.format > this.format) return { code: 'INVALID_INPUT' }
    if (this.diskFull) return { code: 'DISK_FULL' }
    if (slot.past.includes(save)) return done(slot)
    if (number === 1 && this.elsewhere(window)) return this.playingElsewhere()
    if (saveIn(slot) !== after) return this.newer(number, after, game)
    // il sito è tornato alla copia della notte, e quella conservata non c'è più: l'unica rimasta è questa
    if (number === 1 && slot.copy && kept !== null && !this.knows(kept)) return this.newer(number, after, game)
    return this.write(number, { shown: { save, base, name, summary, savedAt: this.date(), picture: picture !== null }, picture, file }, game)
  }

  copy({ save, from, to, saw, window }: CopyRequest): SaveAnswer | SiteRefusal {
    const source = this.memory.slots[from], target = this.memory.slots[to]
    if (this.diskFull) return { code: 'DISK_FULL' }
    if (target.past.includes(save)) return done(target)
    if (to === 1 && this.elsewhere(window)) return this.playingElsewhere()
    if (!source.copy || saveIn(source) !== saw.from) return this.newer(from, saw.from)
    if (saveIn(target) !== saw.to) return this.newer(to, saw.to)
    return this.write(to, { ...source.copy, shown: { ...source.copy.shown, save, base: saw.from, savedAt: this.date() } }, source.games[0])
  }

  erase(number: SlotNumber, { erase, saw, copies }: EraseRequest): SaveAnswer | SiteRefusal {
    const slot = this.memory.slots[number], there = saveIn(slot)
    if (slot.past.includes(erase)) return done(slot)
    const alreadyGone = there === null && saw !== null && slot.past.includes(saw)
    if (there !== saw && !alreadyGone) return this.newer(number, saw)
    const codes = new Set([erase, ...(saw === null ? [] : [saw]), ...copies, ...slot.past])
    return this.keep(number, { ...slot, copy: null, past: [...codes].slice(0, CODES) })
  }

  play({ window, take }: PlayRequest): PlayAnswer | SiteRefusal {
    if (!take && this.elsewhere(window)) return this.playingElsewhere()
    this.memory = { ...this.memory, playing: { window, seenAt: this.now() } }
    return { build: this.build }
  }
  leave(window: Uuid): void {
    if (this.memory.playing?.window === window) this.memory = { ...this.memory, playing: null }
  }

  /** Sta giocando un'altra finestra, e si è fatta sentire da poco. */
  private elsewhere(window: Uuid): boolean {
    const { playing } = this.memory
    return playing !== null && playing.window !== window && this.now() - playing.seenAt <= SILENT
  }
  private playingElsewhere(): SiteRefusal {
    return { code: 'PLAYING_ELSEWHERE', savedAt: this.memory.slots[1].copy?.shown.savedAt ?? null }
  }
  private newer(number: SlotNumber, saw: Uuid | null, game?: Uuid): SiteRefusal {
    const { copy, past, games } = this.memory.slots[number]
    const knew = (saw !== null && past.includes(saw)) || (game !== undefined && games.includes(game))
    return { code: 'NEWER_COPY', slot: number, now: copy?.shown ?? null, knew }
  }
  private date(): string { return new Date(this.now()).toISOString() }
  private knows(code: Uuid): boolean { return Object.values(this.memory.slots).some(({ past }) => past.includes(code)) }

  private write(number: SlotNumber, copy: Copy, game: Uuid): SaveAnswer {
    const { past, games } = this.memory.slots[number]
    return this.keep(number, {
      copy,
      past: [copy.shown.save, ...past].slice(0, CODES),
      games: [game, ...games.filter((known) => known !== game)].slice(0, GAMES),
    })
  }
  private keep(number: SlotNumber, slot: Slot): SaveAnswer {
    this.memory = { ...this.memory, slots: { ...this.memory.slots, [number]: slot } }
    return done(slot)
  }
}
