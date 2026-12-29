// Chi gioca, e se si è ancora dentro (docs/tecnica/salvataggi.md, 6). Un account gioca in una finestra alla volta (PA-105): questa chiede il
// posto quando apre una partita, lo tiene con un segnale ogni trenta secondi, e lo lascia quando la chiude. È una comodità: che non si perda
// niente lo garantisce il codice della copia di prima (`after`), non il posto.
import type { SiteRefusal, Uuid } from '../shared/saves'
import type { SavesState } from './messages'
import type { SiteLink } from './site'

export interface PresenceParts {
  readonly window: Uuid
  readonly site: Pick<SiteLink, 'play' | 'leave'>
  readonly after: (time: number, run: () => void) => () => void
  /** Il posto è passato di mano: le altre finestre di questo browser lo sanno subito, senza aspettare il loro segnale. */
  readonly took: () => void
  /** È cambiato qualcosa di ciò che si vede qui sotto. */
  readonly changed: () => void
  readonly report: (error: unknown) => void
}

/** Ogni quanto si manda il segnale, in millisecondi (PA-105). */
const BEAT = 30_000
/** Quanto si aspetta il posto prima di aprire lo stesso: senza la rete si gioca con ciò che c'è in questo browser. */
const ENOUGH = 4_000

export class Presence {
  /** Il posto ce l'ha un'altra finestra: qui la partita è ferma, finché il giocatore non sceglie (PA-107). */
  elsewhere = false
  /** Se il sito riconosce ancora questo account (PA-122, PA-125). Torna da solo com'era, appena rientra. */
  access: SavesState['access'] = 'in'
  /** La versione del gioco che il sito sta servendo (SC-128). */
  build: string | null = null

  private playing = false
  private cancel: (() => void) | null = null
  /** I segnali partono uno alla volta: un «qui non si gioca più» non deve arrivare dopo il «qui si gioca» che lo segue. */
  private turn: Promise<unknown> = Promise.resolve()
  private beating = false
  /** Le finestre di questo browser che sono morte, forse senza riuscire a dirlo, e se il sito adesso lo sa: finché le aspetta, il posto sembra di un'altra. */
  private readonly dead = new Map<Uuid, boolean>()

  constructor(private readonly parts: PresenceParts) {}

  /** Queste finestre non ci sono più: prima di chiedere il posto si libera il loro. Se era di qualcun altro non cambia niente. */
  bury(windows: Iterable<Uuid>): void { for (const window of windows) if (!this.dead.has(window)) this.dead.set(window, false) }
  /** Lo dice al sito adesso. Risponde se ce n'era una che non sapeva ancora: allora vale la pena di riprovare ciò che ha rifiutato. */
  free(): Promise<boolean> {
    const freed = this.turn.then(() => this.freeDead())
    this.turn = freed.catch(this.parts.report)
    return freed
  }
  private async freeDead(): Promise<boolean> {
    let any = false
    for (const [window, told] of this.dead) {
      if (told || (await this.parts.site.leave(window)).is !== 'yes') continue
      this.dead.set(window, true)
      any = true
    }
    return any
  }

  /** Chiede il posto. Se ce l'ha un'altra finestra dice quando ha salvato l'ultima volta; `take` glielo toglie («Continua qui»). */
  async claim(take: boolean): Promise<{ readonly savedAt: string | null } | null> {
    const no = await this.soon(this.ask(take))
    if (no?.code === 'PLAYING_ELSEWHERE') {
      // chi stava giocando qui, e voleva aprirne un'altra, scopre così che la sua è passata di là
      if (this.playing) this.stopHere()
      return { savedAt: no.savedAt }
    }
    if (take) this.parts.took()
    return null
  }
  /** Una partita è aperta: da qui in poi parte il segnale. */
  begin(): void {
    this.playing = true
    this.elsewhere = false
    this.next()
  }
  /** Non ce n'è più nessuna. */
  end(): void {
    this.stop()
    this.playing = this.elsewhere = false
    this.turn = this.turn.then(() => this.parts.site.leave(this.parts.window)).catch(this.parts.report)
  }
  /** La pagina se ne va: da qui non parte più niente. */
  stop(): void {
    this.cancel?.()
    this.cancel = null
  }

  /** Il segnale, adesso: ogni trenta secondi, e quando qualcosa fa pensare che il posto sia passato di mano. */
  async beat(): Promise<void> {
    if (!this.playing || this.elsewhere || this.beating) return
    this.beating = true
    this.stop()
    const no = await this.ask(false)
    this.beating = false
    if (!this.playing) return
    if (no?.code === 'PLAYING_ELSEWHERE') return this.stopHere()
    this.next()
  }
  private stopHere(): void {
    this.stop()
    this.elsewhere = true
    this.parts.changed()
  }
  private next(): void {
    this.stop()
    this.cancel = this.parts.after(BEAT, () => { this.beat().catch(this.parts.report) })
  }

  /** Che cosa dice di chi è dentro una risposta qualsiasi del sito; null se era un sì. Quando il sito non ce la fa non dice niente. */
  hear(no: SiteRefusal | null): void {
    if (no?.code === 'UNAVAILABLE' || no?.code === 'BUSY') return
    const access = no?.code === 'AUTH_REQUIRED' ? 'over' : no?.code === 'ACCOUNT_CHANGED' ? 'another' : 'in'
    if (access === this.access) return
    this.access = access
    this.parts.changed()
  }

  private ask(take: boolean): Promise<SiteRefusal | null> {
    const asked = this.turn.then(async () => {
      const { site, window } = this.parts
      await this.freeDead()
      const reply = await site.play(take ? { window, take } : { window })
      if (reply.is === 'silence') return null
      const no = reply.is === 'no' ? reply.no : null
      this.hear(no)
      if (reply.is === 'yes' && this.build !== reply.answer.build) {
        this.build = reply.answer.build
        this.parts.changed()
      }
      return no
    })
    this.turn = asked.catch(this.parts.report)
    return asked
  }
  /** Se il sito tarda si va avanti: il segnale dopo dirà se il posto è di un altro. */
  private soon(asked: Promise<SiteRefusal | null>): Promise<SiteRefusal | null> {
    return new Promise((resolve, reject) => {
      const cancel = this.parts.after(ENOUGH, () => resolve(null))
      asked.finally(cancel).then(resolve, reject)
    })
  }
}
