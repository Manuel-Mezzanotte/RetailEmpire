// Se il computer ce la fa (SC-154; docs/tecnica/negozio-3d.md, 8). Conti puri: una misura al secondo dei fotogrammi veri, e un avviso se per mezzo
// minuto tre su quattro sono troppo lente. *Perché non tutte:* un computer lento ha anche momenti buoni; e uno buono, qualche secondo brutto.

/** Quanto dura una misura, in millesimi di secondo veri, e quante se ne guardano. */
const MEASURE = 1000, MEASURES = 30
/** Sotto tanti fotogrammi al secondo una misura è lenta. */
const ENOUGH = 25
/** Quante devono essere lente: tre su quattro. */
const MOST = Math.ceil(MEASURES * 0.75)
/** Fra due fotogrammi non passa mai così tanto: il computer dormiva. */
const ASLEEP = 5000

export class FrameRate {
  private measures: number[] = []
  private frames = 0
  /** Quando è cominciata questa misura, e l'ultimo fotogramma. `null`: si comincia dal prossimo. */
  private since: number | null = null
  private last = 0

  /** Si ricomincia da capo: la pagina non si vedeva, o è cambiata la qualità. */
  restart(): void {
    this.measures = []
    this.since = null
  }

  /** Un fotogramma, a quest'ora. Restituisce quanti ne fa al secondo, se da mezzo minuto sono troppo pochi; se no `null`. */
  frame(now: number): number | null {
    if (this.since !== null && now - this.last > ASLEEP) this.restart()
    this.last = now
    if (this.since === null) {
      this.since = now
      this.frames = 0
      return null
    }
    this.frames++
    if (now - this.since < MEASURE) return null
    this.measures.push((this.frames * 1000) / (now - this.since))
    this.since = now
    this.frames = 0
    if (this.measures.length > MEASURES) this.measures.shift()
    if (this.measures.length < MEASURES || this.measures.filter((one) => one < ENOUGH).length < MOST) return null
    return Math.round(this.measures.reduce((sum, one) => sum + one, 0) / MEASURES)
  }
}
