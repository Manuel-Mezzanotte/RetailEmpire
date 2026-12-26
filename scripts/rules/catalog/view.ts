// Ciò che si ricava dagli otto file e serve ai controlli: quale merce sta in quale arredo, che cosa apre ogni anello, quali nodi
// servono prima. Un conto si fa la prima volta che un controllo lo chiede.
import { misfitOf } from '../../../src/catalog/fits'
import type { PaintNames } from '../../../src/shared/models'
import { codes, decimals, list, words, type Files, type Row } from './csv'
import { readGuide, type Guide } from './guide'
import { RINGS, transform } from './transform'

/** I documenti con cui il catalogo si confronta. */
export interface Documents {
  readonly guide: string
  /** I capitoli di docs/progetto, dal nome del file. */
  readonly chapters: ReadonlyMap<string, string>
  /** docs/CATALOGO.md. */
  readonly page: string
  /** Se c'è un file, con il percorso che ha in un collegamento di CATALOGO.md. */
  readonly exists: (file: string) => boolean
}

/** Un anello di un nodo: `number` conta da 1. */
export interface Ring {
  readonly node: Row<'nodi'>
  readonly number: number
  readonly opens: readonly string[]
  readonly phase: number
  readonly text: string
  /** La parola `serve`, com'è scritta: gli altri nodi che mancano per usare ciò che si apre. */
  readonly needs: string
}
/** Dei nodi, e fino a quale anello di ognuno. */
export type Wanted = ReadonlyMap<string, number>

const once = <T>(make: () => T): (() => T) => {
  let made: { readonly value: T } | undefined
  return () => (made ??= { value: make() }).value
}
const byId = <R extends { readonly id: string }>(rows: readonly R[]): ReadonlyMap<string, R> => new Map(rows.map((row) => [row.id, row]))

/** Una voce che ci deve essere: se manca il controllo si ferma, e dice quale. */
export function need<T>(found: T | undefined, what: string): T {
  if (found === undefined) throw new Error(`manca ${what}`)
  return found
}
/** Ingombri, spazi e costi, in centesimi. */
export const hundredths = (text: string): number => decimals(text, 2) ?? Number.NaN
export const ringKey = (node: string, ring: number): string => `${node}, anello ${ring}`
/** `node-upper-floors:2` è un nodo fino al secondo anello; senza numero, fino al primo. */
export function wantedOf(text: string): [node: string, ring: number] {
  const [node, ring] = text.split(':')
  return [node, Number(ring ?? 1)]
}
/** Tutti i nodi di più elenchi, ognuno fino all'anello più alto. */
export function together(...groups: Iterable<readonly [string, number]>[]): Wanted {
  const all = new Map<string, number>()
  for (const group of groups) for (const [node, ring] of group) all.set(node, Math.max(ring, all.get(node) ?? 0))
  return all
}

export class View {
  readonly furniture: ReadonlyMap<string, Row<'arredi'>>
  readonly products: ReadonlyMap<string, Row<'prodotti'>>
  /** Ciò che il negozio usa e non vende (CA-42). */
  readonly supplies: ReadonlyMap<string, Row<'materiali'>>
  readonly departments: ReadonlyMap<string, Row<'reparti'>>
  readonly shapes: ReadonlyMap<string, Row<'forme'>>
  readonly roles: ReadonlyMap<string, Row<'ruoli'>>
  readonly nodes: ReadonlyMap<string, Row<'nodi'>>
  readonly structure: ReadonlyMap<string, Row<'struttura'>>
  /** I prodotti di base, senza le varianti. */
  readonly basic: readonly Row<'prodotti'>[]
  readonly variants: readonly Row<'prodotti'>[]

  constructor(readonly files: Files, private readonly paint: PaintNames, readonly documents?: Documents) {
    this.furniture = new Map(files.arredi.rows.map((row) => [row.codice, row]))
    this.products = byId(files.prodotti.rows)
    this.supplies = byId(files.materiali.rows)
    this.departments = byId(files.reparti.rows)
    this.shapes = byId(files.forme.rows)
    this.roles = byId(files.ruoli.rows)
    this.nodes = byId(files.nodi.rows)
    this.structure = byId(files.struttura.rows)
    this.basic = files.prodotti.rows.filter((row) => row.variante === 'no')
    this.variants = files.prodotti.rows.filter((row) => row.variante === 'sì')
  }

  readonly guide = once((): Guide => readGuide(need(this.documents, 'la guida').guide))
  /** Il catalogo com'è nel gioco, e ciò che non si riesce a leggere. */
  readonly game = once(() => transform(this.files, this.paint))

  // ---------------------------------------------------------------- una voce sola
  /** Un arredo che ci deve essere. */
  piece(code: string): Row<'arredi'> { return need(this.furniture.get(code), `l’arredo ${code}`) }
  product(id: string): Row<'prodotti'> { return need(this.products.get(id), `il prodotto ${id}`) }
  /** Un prodotto o un materiale. */
  goods(id: string): Row<'materiali'> { return this.supplies.get(id) ?? this.product(id) }

  private readonly read = new WeakMap<object, ReadonlyMap<string, string>>()
  /** La colonna `dati`, parola per parola. */
  data(row: { readonly dati: string }): ReadonlyMap<string, string> {
    const known = this.read.get(row) ?? words(row.dati)
    this.read.set(row, known)
    return known
  }
  /** Le tre misure di un prodotto in centimetri: le sue, o quelle della sua forma. */
  measures(product: Row<'prodotti'>): readonly [width: number, depth: number, height: number] {
    const own = this.data(product).get('misure')?.split('x'), shape = need(this.shapes.get(product.forma), `la forma ${product.forma}`)
    const [width, depth, height] = (own ?? [shape.larga_cm, shape.profonda_cm, shape.alta_cm]).map(Number)
    return [width, depth, height]
  }

  // ---------------------------------------------------------------- la merce negli arredi
  readonly inStockroom = (row: Row<'arredi'>): boolean => row.categoria === 'Magazzino e logistica' && row.spazio !== ''
  /** Una cassa ha un ripiano, ma solo per i materiali (ME-112). */
  readonly isCheckout = (row: Row<'arredi'>): boolean => row.categoria === 'Casse e pagamenti' && row.spazio !== ''
  /** Gli arredi di sala che espongono merce, le casse e quelli da deposito. */
  readonly onSale = once(() => [...this.furniture.values()].filter((row) => row.spazio !== '' && !this.inStockroom(row) && !this.isCheckout(row)))
  readonly checkouts = once(() => [...this.furniture.values()].filter(this.isCheckout))
  readonly stockroom = once(() => [...this.furniture.values()].filter(this.inStockroom))
  /** Quanti pezzi stanno in un ripiano (ME-15). */
  capacity(piece: Row<'arredi'>, goods: Row<'materiali'>): number {
    return piece.spazio === '' ? 0 : Math.floor(hundredths(piece.spazio) / hundredths(goods.ingombro))
  }

  private readonly fitting = once(() => {
    const { FURNITURE, PRODUCTS, SUPPLIES, SHAPES } = this.game().catalog, shapes = new Map(SHAPES.map((shape) => [shape.id, shape]))
    const shownOn = new Map<string, Set<string>>(), keptIn = new Map<string, Set<string>>(), shows = new Map<string, Set<string>>(FURNITURE.map(({ code }) => [code, new Set()]))
    for (const goods of [...PRODUCTS, ...SUPPLIES]) {
      const shape = shapes.get(goods.shape), holders = FURNITURE.filter((model) => shape !== undefined && misfitOf(model, goods, shape) === null)
      shownOn.set(goods.id, new Set(holders.filter(({ category }) => category !== 'stockroom').map(({ code }) => code)))
      keptIn.set(goods.id, new Set(holders.filter(({ category }) => category === 'stockroom').map(({ code }) => code)))
      for (const { code } of holders) shows.get(code)?.add(goods.id)
    }
    return { shownOn, keptIn, shows }
  })
  /** I codici degli arredi di sala dove un prodotto si può esporre (CA-12), o un materiale tenere (ME-112). */
  shownOn(id: string): ReadonlySet<string> { return need(this.fitting().shownOn.get(id), `il prodotto o il materiale ${id}`) }
  /** Quelli da deposito dove si può conservare (CA-13). */
  keptIn(id: string): ReadonlySet<string> { return need(this.fitting().keptIn.get(id), `il prodotto o il materiale ${id}`) }
  /** Tutti i prodotti e i materiali che un arredo può tenere. */
  holds(code: string): ReadonlySet<string> { return need(this.fitting().shows.get(code), `l’arredo ${code}`) }

  // ---------------------------------------------------------------- l'albero
  /** Quanti punti costa ogni anello di un nodo. */
  readonly costs = (node: Row<'nodi'>): number[] => node.costi.split('+').map(Number)
  readonly rings = once((): readonly Ring[] => this.files.nodi.rows.flatMap((node) => this.costs(node).map((_, i): Ring => {
    const number = RINGS[i] ?? 5, data = words(node[`dati_${number}`])
    return { node, number, opens: list(node[`apre_${number}`]), phase: Number(data.get('fase') ?? node.fase), text: node[`testo_${number}`], needs: data.get('serve') ?? '' }
  })))
  private readonly ringsByKey = once(() => new Map(this.rings().map((ring) => [ringKey(ring.node.id, ring.number), ring])))
  ring(node: string, number: number): Ring | undefined { return this.ringsByKey().get(ringKey(node, number)) }
  /** Gli anelli che aprono ogni cosa. */
  readonly openedBy = once(() => {
    const found = new Map<string, Ring[]>()
    for (const ring of this.rings()) for (const thing of ring.opens) found.set(thing, [...(found.get(thing) ?? []), ring])
    return found
  })

  /** Questi nodi e tutti quelli che servono prima: di quelli basta il primo anello (SV-17, SV-18). */
  withRequired(wanted: Wanted): Wanted {
    const all = new Map(wanted), toRead = [...wanted.keys()]
    for (let node = toRead.pop(); node !== undefined; node = toRead.pop()) {
      for (const before of list(need(this.nodes.get(node), `il nodo ${node}`).richiede)) if (!all.has(before)) {
        all.set(before, 1)
        toRead.push(before)
      }
    }
    return all
  }
  /** Quanti punti costano questi nodi, con quelli che servono prima. */
  points(wanted: Wanted): number {
    let total = 0
    for (const [node, ring] of this.withRequired(wanted)) for (const cost of this.costs(need(this.nodes.get(node), `il nodo ${node}`)).slice(0, ring)) total += cost
    return total
  }
  /** Ciò che si può comprare senza spendere punti (CA-33): codici degli arredi e id di tutto il resto. */
  readonly atStart = once((): ReadonlySet<string> => new Set([
    ...[...this.structure.values()].filter(({ nodo }) => nodo === 'partenza').map(({ id }) => id),
    ...[...this.furniture.values()].filter(({ nodo }) => nodo === 'partenza').map(({ codice }) => codice),
    ...[...this.products.values(), ...this.supplies.values()].filter(({ nodo }) => nodo === 'partenza').map(({ id }) => id),
  ]))
  /** Tutto ciò che si può comprare avendo questi nodi. */
  available(nodes: Wanted): ReadonlySet<string> {
    const all = new Set(this.atStart())
    for (const [node, last] of nodes) for (let number = 1; number <= last; number++) for (const thing of this.ring(node, number)?.opens ?? []) all.add(thing)
    return all
  }
  /** In quale anello del suo nodo si apre un arredo. */
  readonly ringOf = (piece: Row<'arredi'>): number => Number(this.data(piece).get('anello') ?? 1)

  // ---------------------------------------------------------------- i capitoli
  /** Il testo di un capitolo, dalla cifra con cui comincia il nome del file. */
  chapter(number: number): string {
    const found = [...need(this.documents, 'la cartella dei capitoli').chapters].find(([name]) => name.startsWith(`${number}-`))
    return need(found, `il capitolo ${number}`)[1]
  }
  /** Le righe della prima tabella sotto una regola, trovata dal suo titolo. Senza la testata; vuoto se non c'è. */
  chapterTable(number: number, title: string): string[][] {
    const text = this.chapter(number), start = text.split('\n').findIndex((line) => /^\*\*[A-Z]{2}-\d+ · /.test(line) && line.replace('💡 ', '').includes(` · ${title}.**`))
    if (start < 0) return []
    const lines = text.split('\n').slice(start + 1), end = lines.findIndex((line) => /^\*\*[A-Z]{2}-E?\d+ · |^#/.test(line))
    const section = end < 0 ? lines : lines.slice(0, end), first = section.findIndex((line) => line.startsWith('|'))
    if (first < 0) return []
    const table = section.slice(first), last = table.findIndex((line) => !line.startsWith('|'))
    return (last < 0 ? table : table.slice(0, last)).slice(2).map(cellsOf)
  }
}

/** Le celle di una riga di una tabella dei documenti. */
export const cellsOf = (line: string): string[] => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim())
/** I codici di un elenco che ci sono davvero. */
export const known = (view: View, cell: string): string[] => codes(cell).filter((code) => view.furniture.has(code))
