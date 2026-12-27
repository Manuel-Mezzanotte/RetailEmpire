// I colli che scendono dal camion (AS-101; docs/tecnica/negozio-3d.md, 4.5). Le regole li dicono tutti nello stesso istante, allo scarico e
// nei moduli del magazzino: qui compaiono uno dopo l'altro, e allo stesso passo spariscono dal cassone. Calcolo puro.

/** In quanto cresce un collo, quanto dopo quello di prima, e in quanto devono esserci tutti, in secondi. */
const GROWS = 0.3, EVERY = 0.15, LASTS = 1.5

export class Landing {
  private clock = 0
  /** Quelli arrivati dall'ultimo fotogramma, in ordine. */
  private due: { readonly place: string; readonly box: number }[] = []
  /** Quando comincia a comparire ogni collo, posto per posto. */
  private readonly starts = new Map<string, Map<number, number>>()
  /** I posti che si svuotano, in ordine, e quando comincia a sparire il collo di ognuno. */
  private going: string[] = []
  private readonly ends = new Map<string, number>()

  /** Al posto `place` ne sono arrivati altri: dal numero `from` al numero `to`, escluso, contando da 0. */
  add(place: string, from: number, to: number): void { for (let box = from; box < to; box++) this.due.push({ place, box }) }
  /** Il collo che sta lì da solo se ne va, dopo quelli già detti. */
  leave(place: string): void { this.going.push(place) }
  /** Lì non c'è più ciò che c'era. */
  forget(place: string): void {
    this.starts.delete(place)
    this.ends.delete(place)
    this.due = this.due.filter((one) => one.place !== place)
    this.going = this.going.filter((one) => one !== place)
  }

  /** Un fotogramma. `places`: dove è cambiato qualcosa; `gone`: dove non c'è più niente; `settled`: un collo ha finito. `calm`: hanno già finito tutti (AS-107). */
  tick(seconds: number, calm: boolean): { readonly places: readonly string[]; readonly gone: readonly string[]; readonly settled: boolean } {
    const before = this.clock, places = new Set([...this.due.map(({ place }) => place), ...this.starts.keys(), ...this.going, ...this.ends.keys()])
    const every = (many: number): number => Math.min(EVERY, (LASTS - GROWS) / Math.max(1, many - 1)), growing = every(this.due.length), shrinking = every(this.going.length)
    this.clock += seconds
    this.due.forEach(({ place, box }, i) => {
      const starts = this.starts.get(place) ?? new Map<number, number>()
      this.starts.set(place, starts.set(box, before + i * growing))
    })
    this.going.forEach((place, i) => { this.ends.set(place, before + i * shrinking) })
    this.due = []
    this.going = []
    if (calm) this.starts.clear()
    const gone = [...this.ends].filter(([, start]) => calm || this.clock >= start + GROWS).map(([place]) => place)
    for (const place of gone) this.ends.delete(place)
    let settled = gone.length > 0 || (calm && places.size > 0)
    for (const [place, starts] of this.starts) {
      for (const [box, start] of starts) if (this.clock >= start + GROWS) { starts.delete(box); settled = true }
      if (!starts.size) this.starts.delete(place)
    }
    return { places: [...places], gone, settled }
  }
  /** Quanto è grande un collo, da 0 a 1. */
  sizeOf(place: string, box: number): number {
    const end = this.ends.get(place)
    if (end !== undefined) return 1 - Math.min(1, Math.max(0, (this.clock - end) / GROWS)) ** 3
    const start = this.starts.get(place)?.get(box)
    if (start === undefined) return 1
    const left = 1 - Math.min(1, Math.max(0, (this.clock - start) / GROWS))
    return 1 - left ** 3
  }
}
