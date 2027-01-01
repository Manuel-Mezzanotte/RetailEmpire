// Dove aspettano le copie: nel browser e, finché questa finestra è aperta, anche in memoria. Così se il browser non riesce a scrivere la
// copia parte lo stesso (docs/tecnica/salvataggi.md, 5). Chi lo usa cambia le righe una volta alla volta: lo fa ./process.ts, con `turn`.
import type { Uuid } from '../shared/saves'
import type { Bytes, CopyFile, Row } from './rows'

/** Che cosa cambia nel browser, in una scrittura sola. */
export interface Change {
  readonly put: readonly Row[]
  readonly files: readonly CopyFile[]
  readonly remove: readonly Uuid[]
}
/** L'ultima copia fatta o aperta da una finestra: da lì si rifanno le mosse, se le regole si rompono (docs/TECNICA.md, 8). */
export interface Last {
  readonly window: Uuid
  readonly player: string
  readonly file: Bytes
}
/** La memoria del browser: la vedono tutte le finestre. In quella vera c'è IndexedDB (./indexed-db.ts). */
export interface Disk {
  /** In una transazione sola legge le righe di un account e scrive ciò che `edit` risponde. Se fallisce non ha scritto niente. */
  edit(player: string, edit: (rows: readonly Row[]) => Change): Promise<void>
  file(save: Uuid): Promise<CopyFile | null>
  /** Mette da parte l'ultima copia di una finestra, e toglie quelle delle finestre chiuse. */
  setLast(last: Last, open: ReadonlySet<Uuid>): Promise<void>
  /** Segna che un account è entrato adesso, e toglie le copie di quelli che non rientrano da troppo tempo (`entered`, in ./rows.ts). */
  enter(player: string, now: number, open: ReadonlySet<Uuid>): Promise<void>
  /** Toglie tutto ciò che è di un account. */
  wipe(player: string): Promise<void>
}
export interface ShelfParts {
  readonly disk: Disk
  readonly player: string
  /** Aspetta una promessa al massimo per un certo tempo, in millisecondi; poi lancia un errore. */
  readonly within: <T>(time: number, work: Promise<T>) => Promise<T>
  readonly report: (error: unknown) => void
}

/** Quanto si aspetta il browser, in millisecondi. Se non ce la fa si riprova una volta, e poi si va avanti senza. */
const WRITE = 5_000

type Edit = (rows: readonly Row[]) => readonly Row[]

export class Shelf {
  /** Le righe dell'account, com'erano l'ultima volta che si è guardato. Ci sono anche quelle che il browser non ha potuto scrivere. */
  rows: readonly Row[] = []

  /** Le copie fatte da questa finestra: per spedirle non si rileggono. */
  private readonly files = new Map<Uuid, CopyFile>()
  /** Il browser l'ultima volta non è riuscito a scrivere: ciò che non ha scritto né tolto si riprova con la copia dopo. */
  private broken = false
  private readonly unwritten = new Map<Uuid, Row>()
  private readonly unremoved = new Set<Uuid>()

  constructor(private readonly parts: ShelfParts) {}

  /** Se una copia è al sicuro nel browser: chiudendo la pagina resta lì. */
  stored(save: Uuid): boolean { return !this.unwritten.has(save) }

  /** Rilegge le righe: intanto un'altra finestra può averne aggiunte o tolte. Dice se il browser ha risposto. */
  look(): Promise<boolean> { return this.write((rows) => rows, 1) }

  /**
   * Cambia le righe. `edit` riceve quelle di adesso e può essere chiamata più volte: non deve fare nient'altro. `file` è ciò che pesa
   * della copia nuova, se ce n'è una.
   */
  async change(edit: Edit, file?: CopyFile): Promise<void> {
    if (file) this.files.set(file.save, file)
    // dopo un rifiuto si riprova solo quando c'è una copia nuova: a ogni passo costerebbe altri cinque secondi
    await this.write(edit, file ? 2 : this.broken ? 0 : 1)
    for (const save of this.files.keys()) if (!this.rows.some((row) => row.save === save)) this.files.delete(save)
  }

  async file(save: Uuid): Promise<CopyFile | null> { return this.files.get(save) ?? this.parts.within(WRITE, this.parts.disk.file(save)) }

  /** L'account non esiste più: di lui non resta niente, nemmeno in memoria. */
  async wipe(): Promise<void> {
    const { disk, player, within } = this.parts
    this.rows = []
    for (const kept of [this.files, this.unwritten, this.unremoved]) kept.clear()
    await within(WRITE, disk.wipe(player))
  }

  private async write(edit: Edit, tries: number): Promise<boolean> {
    const { disk, player, within, report } = this.parts
    for (let i = 0; i < tries; i++) {
      let next: readonly Row[] = []
      try {
        await within(WRITE, disk.edit(player, (there) => {
          next = edit(this.merged(there))
          return this.difference(there, next)
        }))
      } catch (error) {
        report(error)
        continue
      }
      this.rows = next
      this.broken = false
      this.unwritten.clear()
      this.unremoved.clear()
      return true
    }
    this.broken = true
    this.inMemory(edit)
    return false
  }

  /** Che cosa scrivere nel browser perché ci siano le righe `next`. */
  private difference(there: readonly Row[], next: readonly Row[]): Change {
    const before = new Set(there), known = new Set(there.map(({ save }) => save)), wanted = new Set(next.map(({ save }) => save))
    return {
      put: next.filter((row) => !before.has(row)),
      files: next.flatMap(({ save }) => (known.has(save) ? [] : this.files.get(save) ?? [])),
      remove: there.flatMap(({ save }) => (wanted.has(save) ? [] : save)),
    }
  }

  /** Il browser non scrive: si va avanti con ciò che si sa, e ciò che non è stato scritto si segna. */
  private inMemory(edit: Edit): void {
    const before = this.rows, next = edit(before)
    for (const { save } of before) {
      if (next.some((row) => row.save === save)) continue
      this.unwritten.delete(save)
      this.unremoved.add(save)
    }
    for (const row of next) if (!before.includes(row)) this.unwritten.set(row.save, row)
    this.rows = next
  }

  /** Le righe del browser, con le correzioni che non è riuscito a scrivere. */
  private merged(there: readonly Row[]): readonly Row[] {
    if (this.unwritten.size === 0 && this.unremoved.size === 0) return there
    // una riga che intanto un'altra finestra ha tolto non torna: qui non c'è più nemmeno ciò che pesa
    const still = [...this.unwritten.values()].filter(({ save }) => this.files.has(save) || there.some((row) => row.save === save))
    return [...there.filter(({ save }) => !this.unremoved.has(save) && !this.unwritten.has(save)), ...still]
  }
}
