// Chi fa scorrere il tempo (docs/tecnica/regole.md, 2): il solo file che guarda l'orologio del computer.
import { STEP } from '../catalog'

/** Quanti passi al massimo si recuperano in una volta. Il resto si lascia perdere: il negozio rallenta e nessun minuto si salta (PA-41). */
const MOST_STEPS = 5
/** Un segnale può arrivare un soffio prima della sua ora, perché il browser arrotonda l'orologio. In millesimi di secondo. */
const EARLY = 10
/** Su quanto tempo si misura il ritmo, in millesimi di secondo. */
const SECOND = 1_000
/** Quanto dura un pezzo di un lavoro lungo, in millesimi di secondo. */
const PIECE = 50

/**
 * Un lavoro lungo, come il salto (PA-84), un pezzo dopo l'altro. Fra due pezzi si leggono le buste arrivate. `piece` lavora finché `enough` non
 * dice basta, e dice se ce n'è ancora.
 */
export function inPieces(piece: (enough: () => boolean) => boolean, clock: () => number = () => performance.now()): void {
  setTimeout(() => {
    const start = clock()
    if (piece(() => clock() - start >= PIECE)) inPieces(piece, clock)
  }, 0)
}

/** Un passo dura 100 millesimi di minuto di gioco, che sono 100 millesimi di secondo veri: un secondo vale un minuto (PA-40). */
export class Loop {
  private timer: ReturnType<typeof setInterval> | null = null
  /** Quando tocca al prossimo passo. */
  private due = 0
  private last = 0
  /** I segnali dell'ultimo secondo: quanto tempo vero è passato, e quanto se ne è lasciato perdere. */
  private beats: { readonly at: number; readonly passed: number; readonly lost: number }[] = []

  /** `beat`: quanti passi fare adesso, e il ritmo, cioè tempo di gioco fatto diviso tempo vero passato. */
  constructor(private readonly beat: (steps: number, pace: number) => void, private readonly clock: () => number = () => performance.now()) {}

  /** Il tempo scorre, o sta fermo. Ripartendo si conta da adesso: quello passato da fermi non conta (PA-46). */
  run(on: boolean): void {
    if (on === (this.timer !== null)) return
    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
      return
    }
    this.last = this.clock()
    this.due = this.last + STEP
    this.beats = []
    this.timer = setInterval(() => this.tick(), STEP)
  }

  private tick(): void {
    const now = this.clock()
    if (now < this.due - EARLY) return
    const wanted = Math.floor((now + EARLY - this.due) / STEP) + 1
    const steps = Math.min(wanted, MOST_STEPS)
    this.due += wanted * STEP
    this.beats = this.beats.filter(({ at }) => at > now - SECOND)
    this.beats.push({ at: now, passed: now - this.last, lost: (wanted - steps) * STEP })
    this.last = now
    const sum = (of: 'passed' | 'lost'): number => this.beats.reduce((total, beat) => total + beat[of], 0)
    this.beat(steps, 1 - sum('lost') / Math.max(SECOND, sum('passed')))
  }
}
