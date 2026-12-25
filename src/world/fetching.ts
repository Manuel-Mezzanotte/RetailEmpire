// I modelli che servono a partita aperta, quando si compra o si prende in mano un arredo mai visto (docs/TECNICA.md, 14). Senza rete si
// continua a giocare (PA-102): al posto del modello c'è una forma semplice, e ogni tanto si riprova.
import type { CatalogId } from '../shared/basics'
import type { Library } from './models'
import { report } from './report'

/** Ogni quanto si riprova, in millisecondi. */
const AGAIN = 20_000

export class Fetching {
  private readonly asked = new Set<CatalogId>()
  private readonly later = new Map<CatalogId, ReturnType<typeof setTimeout>>()

  /** `arrived`: di questo arredo adesso c'è qualcosa da disegnare, o c'è di meglio. */
  constructor(private readonly library: Library, private readonly arrived: (id: CatalogId) => void) {}

  /** Qualcosa sta arrivando: intanto si continua a disegnare, anche a gioco fermo. */
  get busy(): boolean { return this.asked.size > 0 }

  want(id: CatalogId): void {
    if (this.asked.has(id) || this.later.has(id) || this.library.has(id)) return
    this.asked.add(id)
    this.library.want({ furniture: [id] }).catch((error: unknown) => {
      report(error)
      this.library.lend(id)
      this.later.set(id, setTimeout(() => {
        this.later.delete(id)
        this.want(id)
      }, AGAIN))
    }).then(() => this.arrived(id)).catch(report).finally(() => this.asked.delete(id))
  }

  close(): void {
    for (const timer of this.later.values()) clearTimeout(timer)
    this.later.clear()
  }
}
