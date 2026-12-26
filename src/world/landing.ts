// I colli che scendono dal camion (AS-101; docs/tecnica/negozio-3d.md, 4.5). Le regole li dicono tutti nello stesso istante, allo scarico e
// nei moduli del magazzino: qui compaiono uno dopo l'altro. Calcolo puro.

/** In quanto cresce un collo, quanto dopo quello di prima, e in quanto devono esserci tutti, in secondi. */
const GROWS = 0.3, EVERY = 0.15, LASTS = 1.5

export class Landing {
  private clock = 0
  /** Quelli arrivati dall'ultimo fotogramma, in ordine. */
  private due: { readonly place: string; readonly box: number }[] = []
  /** Quando comincia a comparire ogni collo, posto per posto. */
  private readonly starts = new Map<string, Map<number, number>>()

  /** Al posto `place` ne sono arrivati altri: dal numero `from` al numero `to`, escluso, contando da 0. */
  add(place: string, from: number, to: number): void { for (let box = from; box < to; box++) this.due.push({ place, box }) }
  /** Lì non c'è più ciò che c'era. */
  forget(place: string): void {
    this.starts.delete(place)
    this.due = this.due.filter((one) => one.place !== place)
  }
  /** Ne manca ancora qualcuno. */
  get busy(): boolean { return this.due.length + this.starts.size > 0 }

  /** Un fotogramma. `places`: dove è cambiato qualcosa; `settled`: un collo ha finito di crescere. `calm`: ci sono già tutti (AS-107). */
  tick(seconds: number, calm: boolean): { readonly places: readonly string[]; readonly settled: boolean } {
    const before = this.clock, places = new Set([...this.due.map(({ place }) => place), ...this.starts.keys()])
    this.clock += seconds
    const every = Math.min(EVERY, (LASTS - GROWS) / Math.max(1, this.due.length - 1))
    this.due.forEach(({ place, box }, i) => {
      const starts = this.starts.get(place) ?? new Map<number, number>()
      this.starts.set(place, starts.set(box, before + i * every))
    })
    this.due = []
    if (calm) this.starts.clear()
    let settled = calm && places.size > 0
    for (const [place, starts] of this.starts) {
      for (const [box, start] of starts) if (this.clock >= start + GROWS) { starts.delete(box); settled = true }
      if (!starts.size) this.starts.delete(place)
    }
    return { places: [...places], settled }
  }
  /** Quanto è cresciuto un collo, da 0 a 1. */
  sizeOf(place: string, box: number): number {
    const start = this.starts.get(place)?.get(box)
    if (start === undefined) return 1
    const left = 1 - Math.min(1, Math.max(0, (this.clock - start) / GROWS))
    return 1 - left ** 3
  }
}
