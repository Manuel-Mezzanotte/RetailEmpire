// L'orologio della vista (docs/tecnica/negozio-3d.md, 7.2): sta 0,2 secondi indietro rispetto alle regole, così il tratto seguente
// è sempre già arrivato anche se un messaggio tarda. Calcolo puro. I tempi sono in secondi veri: un secondo è un minuto di gioco.
import type { Time } from '../shared/basics'

/** Millesimi di minuto di gioco in un secondo vero. */
const SECOND = 1000
/** Quanto si sta indietro, in secondi. */
const BEHIND = 0.2
/** Oltre questo ritardo il browser si era bloccato: si salta al punto giusto. */
const JUMP = 1.5
/** Quanto si accelera per ogni secondo di ritardo di troppo, e fin dove. */
const CATCH_UP = 0.5, SLOWEST = 0.85, FASTEST = 1.25
/** Un fotogramma non può valere di più, in secondi. */
const LONGEST_FRAME = 0.1

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

export class ViewClock {
  /** L'istante che si sta mostrando. */
  time = 0
  /** L'istante a cui sono arrivate le regole. */
  rules = 0
  private pace = 1
  private paused = false
  /** Alla partenza e alla ripresa si aspetta di avere da parte `BEHIND` secondi. */
  private waiting = true

  /** Una partita aperta, o uno stato completo: si riparte da qui. */
  start(now: Time, pace: number, paused: boolean): void {
    this.rules = now / SECOND
    this.time = this.rules
    this.pace = pace
    this.paused = paused
    this.waiting = true
  }

  message(now: Time, pace: number, paused: boolean): void {
    if (this.paused && !paused) this.waiting = true
    this.rules = now / SECOND
    this.pace = pace
    this.paused = paused
  }

  /** `seconds`: quanto è passato dall'ultimo fotogramma. */
  tick(seconds: number): void {
    const dt = clamp(seconds, 0, LONGEST_FRAME)
    const lag = this.rules - this.time
    if (lag > JUMP) { this.time = this.rules - BEHIND; return }
    if (!this.paused && this.waiting) {
      if (lag < BEHIND) return
      this.waiting = false
    }
    const rate = this.pace * clamp(1 + (lag - BEHIND) * CATCH_UP, SLOWEST, FASTEST)
    this.time = Math.min(this.rules, this.time + dt * (this.paused ? Math.max(1, rate) : rate))
  }

  /** Quanto si sta indietro adesso, in secondi. */
  get lag(): number { return this.rules - this.time }
  /** Tutto ciò che le regole hanno deciso è già sullo schermo, e il gioco è fermo. */
  get still(): boolean { return this.paused && this.time >= this.rules }
}
