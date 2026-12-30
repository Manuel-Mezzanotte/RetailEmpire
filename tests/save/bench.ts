// Un banco per provare i salvataggi: il motore vero, dalla porta che usa la pagina, e il sito finto dietro la sua `fetch`. La memoria del
// browser è finta, e il tempo passa solo quando lo dice la prova.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { TestContext } from 'node:test'
import { setImmediate as breathe } from 'node:timers/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import { PLAYER_HEADER, type SlotNumber, type Uuid } from '@/shared/saves'
import { createSavesClient, type ByHand, type FreshCopy, type SavesClient, type SavesState, type SlotsView } from '@/save/client'
import { after } from '@/save/clock'
import type { Files } from '@/save/file'
import { MemoryDisk } from '@/save/memory-disk'
import { SavesProcess } from '@/save/process'
import type { Disk } from '@/save/shelf'
import { createSiteLink } from '@/save/site'
import { createFakeServer, createOtherComputer, VIA_ROMA } from '@/stand-in/server'

export const START = Date.UTC(2026, 11, 25, 14, 0)
export const PICTURE = Uint8Array.of(0xff, 0xd8, 0xff, 1, 2)
export const code = (n: number): Uuid => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
/** La partita di Marta, se non se ne dice un'altra. */
export const GAME = code(900)

/** Una partita al minuto `main`: per queste prove dentro c'è solo quello. `turned`: com'è girata la vista. */
export function copyAt(main: number, { game = GAME, picture = null, turned = 0 }: { readonly game?: Uuid; readonly picture?: FreshCopy['picture']; readonly turned?: number } = {}): FreshCopy {
  return { bytes: new TextEncoder().encode(JSON.stringify({ format: 1, build: 'prova', game, state: { main }, page: { turned } })), summary: { ...VIA_ROMA, main }, picture: picture?.slice() ?? null }
}
export const mainOf = (bytes: Uint8Array | null): number | null => bytes && (JSON.parse(new TextDecoder().decode(bytes)) as { state: { main: number } }).state.main

/** Una finestra del gioco: ciò che i salvataggi le hanno detto, e la porta per parlarci. */
export interface Tab {
  readonly saves: SavesClient
  readonly code: Uuid
  readonly view: SlotsView
  readonly state: SavesState
  /** Tutte le parole di PA-103 che ha letto, in ordine. */
  readonly words: readonly SavesState['word'][]
  /** Per questa finestra il browser non scrive più. */
  broken: boolean
  /** La scheda muore: ciò che stava facendo resta a metà. */
  close(): void
}

export class Bench {
  readonly server = createFakeServer()
  readonly other = createOtherComputer(this.server.site)
  readonly disk = new MemoryDisk()
  /** Il lavoro è quello vero, ma finisce subito: il tempo della prova non deve correre mentre si comprime. Quello del gioco è in parts.test.ts. */
  readonly files: { -readonly [Key in keyof Files]: Files[Key] } = {
    pack: (text) => Promise.resolve(new Uint8Array(gzipSync(text))),
    open: async (file) => new Uint8Array(gunzipSync(file)),
    print: (text) => Promise.resolve(createHash('sha256').update(new TextDecoder().decode(text).replace(/,"page":.*$/, '')).digest('hex')),
  }
  /** Le richieste arrivate alla rete, in ordine: «PUT /api/saves/1». Quelle di chi sta giocando sono a parte, in `signals`. */
  readonly asked: string[] = []
  readonly signals: string[] = []
  /** Gli errori che il motore ha segnalato. */
  readonly reports: string[] = []
  private readonly tabs = new Map<Uuid, MemoryDisk>()
  /** Chi sente che il posto è passato di mano: le altre schede dello stesso browser. */
  private readonly told: { readonly disk: MemoryDisk; readonly window: Uuid; readonly wake: () => void }[] = []

  constructor(private readonly context: TestContext) {
    context.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: START })
    // l'orologio finto riparte da capo con ogni prova: chi disdice adesso un'attesa di questa ne disdirebbe una della prossima
    context.after(() => this.breathe())
  }

  /** Passano dei secondi. Prima e dopo si lascia finire ciò che non li aspetta. */
  async pass(seconds: number): Promise<void> {
    await this.breathe()
    this.context.mock.timers.tick(seconds * 1_000)
    await this.breathe()
  }
  async breathe(): Promise<void> { for (let i = 0; i < 30; i++) await breathe() }
  /** Aspetta che una cosa succeda, a orologio fermo. */
  async until(what: string, happened: () => boolean): Promise<void> {
    for (let i = 0; i < 3_000 && !happened(); i++) await breathe()
    assert.ok(happened(), `non è successo: ${what}`)
  }

  /** Apre una finestra. Con un'altra memoria è un altro browser; con un altro account il sito deve sapere che è entrato lui (`server.player`). */
  open(disk = this.disk, player = 'marta'): Tab {
    const window = crypto.randomUUID(), words: SavesState['word'][] = [], report = (error: unknown): void => { this.reports.push(String(error)) }
    const send: typeof fetch = (input, init) => {
      (input === '/api/play' ? this.signals : this.asked).push(`${init?.method} ${String(input)}`)
      return this.server.fetch(input, init)
    }
    let view: SlotsView = { slots: [null, null, null], last: null, known: false, waiting: [], asking: [], onSite: [null, null, null], here: [] }, state: SavesState = { word: 'saved', savedAt: null, failing: false, elsewhere: false, access: 'in', build: null }
    this.tabs.set(window, disk)
    let alive = true, broken = false
    const seen: Disk = {
      edit: (player, edit) => (broken ? Promise.reject(new Error('il disco del computer è pieno')) : disk.edit(player, edit)),
      file: (save) => disk.file(save),
      setLast: (last, open) => disk.setLast(last, open),
      enter: (who, now, open) => disk.enter(who, now, open),
      wipe: (who) => disk.wipe(who),
    }
    const saves = createSavesClient(player, (news) => {
      if (news.kind === 'slots') view = news.view
      else {
        state = news.state
        if (words.at(-1) !== state.word) words.push(state.word)
      }
    }, (hear) => {
      const work = new SavesProcess({
        player, window, disk: seen, files: this.files, report, after, site: createSiteLink(player, send, report), now: Date.now, uuid: () => crypto.randomUUID(),
        windows: () => Promise.resolve(new Set([...this.tabs].flatMap(([other, where]) => (where === disk ? other : [])))), post: (message) => { if (alive) hear(message) },
        took: () => { for (const tell of [...this.told]) if (tell.disk === disk && tell.window !== window) tell.wake() },
      })
      this.told.push({ disk, window, wake: () => { if (alive) work.hear({ kind: 'online' }) } })
      return { post: (message) => { if (alive && message.kind !== 'start') work.hear(message) }, close: () => work.end() }
    })
    return {
      saves, code: window, words,
      get view() { return view },
      get state() { return state },
      get broken() { return broken },
      set broken(now) { broken = now },
      close: () => {
        alive = false
        this.tabs.delete(window)
        saves.close()
        // come la pagina vera quando se ne va (src/save/client.ts)
        if (this.server.site.memory.playing?.window === window) this.server.fetch('/api/play', { method: 'DELETE', headers: { [PLAYER_HEADER]: player, 'content-type': 'application/json' }, body: JSON.stringify({ window }) }).catch(() => {})
      },
    }
  }

  /** Comincia una partita, con la sua prima copia. Restituisce il suo numero. */
  async begin(tab: Tab, main = 1, game = GAME): Promise<number> {
    const opening = await tab.saves.begin(game, null)
    assert.ok(opening.is === 'ready', `la partita nuova non parte: ${opening.is}`)
    assert.equal(await tab.saves.copy(opening.play, copyAt(main, { game })), 'kept')
    return opening.play
  }
  /** Riapre uno slot senza domande. Restituisce il numero della partita. `take`: «Continua qui». */
  async reopen(tab: Tab, slot: SlotNumber, take = false): Promise<number> {
    const save = tab.view.slots[slot - 1]?.save
    assert.ok(save, `nello slot ${slot} non si vede niente`)
    const opening = await tab.saves.open(slot, save, null, undefined, take)
    assert.ok(opening.is === 'ready', `lo slot ${slot} non si apre: ${opening.is}`)
    return opening.play
  }
  async byHand(tab: Tab, play: number, main: number, byHand: Partial<ByHand> & Pick<ByHand, 'slot'>): Promise<string> {
    return tab.saves.copy(play, copyAt(main), { name: null, saw: tab.view.slots[byHand.slot - 1]?.save ?? null, ...byHand })
  }
  /** «Salvato»: il sito ha confermato tutto. */
  saved(tab: Tab): Promise<void> { return this.until('«Salvato»', () => tab.state.word === 'saved') }
  /** Il minuto della partita che c'è sul sito in uno slot; null se è vuoto. */
  onSite(slot: SlotNumber): number | null { return this.server.site.copyIn(slot)?.shown.summary.main ?? null }
  get inSlots(): readonly (number | null)[] { return ([1, 2, 3] as const).map((slot) => this.onSite(slot)) }
  /** I minuti delle copie che aspettano nel browser, dalla più vecchia. */
  get waiting(): readonly number[] { return [...this.disk.rows.values()].sort((a, b) => a.at - b.at).map(({ summary }) => summary.main) }
}
