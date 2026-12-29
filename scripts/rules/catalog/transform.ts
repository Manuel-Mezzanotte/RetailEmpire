// Dai CSV alle voci del gioco (docs/tecnica/formati.md, 8). Gli elenchi sono in ordine di id: spostare una riga in un CSV cambia solo `line`.
import type { CatalogId } from '../../../src/shared/basics'
import type {
  DepartmentModel, Entry, FurnitureData, FurnitureModel, Goods, Phase, ProductData, ProductModel, RoleModel, ShapeModel, StructurePiece, SupplyModel,
  TreeNodeModel,
} from '../../../src/shared/catalog'
import { textId } from '../../../src/shared/dice'
import type { PaintNames } from '../../../src/shared/models'
import { codes, decimals, FILE_NAMES, LINE, list, words, type Column, type FileName, type Files, type Row } from './csv'
import {
  BRANCHES, CARRIED, CATEGORIES, COLORS, DEMANDS, KEEPS, KEEPS_OR_NONE, PAID_BY, ROLE_KINDS, SEASONS, SHAPE_GROUPS, SIDES, STANDS, YES_NO,
} from './names'
import type { Problem } from './problems'

/** Gli elenchi del gioco, con il nome che hanno nel codice. */
export interface Catalog {
  readonly FURNITURE: readonly FurnitureModel[]
  readonly PRODUCTS: readonly ProductModel[]
  readonly SUPPLIES: readonly SupplyModel[]
  readonly SHAPES: readonly ShapeModel[]
  readonly DEPARTMENTS: readonly DepartmentModel[]
  readonly STRUCTURE: readonly StructurePiece[]
  readonly TREE_NODES: readonly TreeNodeModel[]
  readonly ROLES: readonly RoleModel[]
}

/** Un `dati` è scritto parola per parola: ogni parola ha chi la legge. */
type WordReaders<Data> = Readonly<Record<string, (value: string) => Partial<Data>>>

/** Quanti anelli può avere un nodo: `apre_1` … `apre_5`. */
export const RINGS = [1, 2, 3, 4, 5] as const

export function transform(files: Files, paint: PaintNames): { catalog: Catalog; problems: Problem[] } {
  const problems: Problem[] = []
  const idOfCode = new Map(files.arredi.rows.map((row) => [row.codice, row.id]))
  const known = new Set(FILE_NAMES.flatMap((file) => files[file].rows.map((row) => row.id)))
  // nei tiri una voce vale per il numero del suo id: con due numeri uguali uscirebbero sempre insieme (docs/tecnica/regole.md, 4)
  const numbered = new Map<number, string>()
  for (const file of FILE_NAMES) for (const row of files[file].rows) {
    const number = textId(row.id), other = numbered.get(number)
    if (other !== undefined && other !== row.id) problems.push({ file: `${file}.csv`, line: row[LINE], column: 'id', text: `«${row.id}» e «${other}» nei tiri danno lo stesso numero: ne va cambiato uno` })
    else numbered.set(number, row.id)
  }

  /** Legge le celle di una riga. Ciò che non sa leggere lo segna, e va avanti: così gli errori si leggono tutti insieme. */
  function cells<F extends FileName>(file: F, row: Row<F>) {
    const wrong = (column: Column<F>, text: string): void => { problems.push({ file: `${file}.csv`, line: row[LINE], column, text }) }
    const text = (column: Column<F>): string => (row as Readonly<Record<string, string>>)[column]

    /** `digits`: per quante cifre si sposta la virgola. Dai metri ai millimetri sono 3. */
    function numberIn(value: string, column: Column<F>, digits = 0): number {
      const read = decimals(value, digits)
      if (read === null) wrong(column, `«${value}» non è un numero ${digits === 0 ? 'intero' : `con al massimo ${digits} decimali, scritti dopo un punto`}`)
      return read ?? 0
    }
    const number = (column: Column<F>, digits = 0): number => numberIn(text(column), column, digits)

    function nameIn<T>(value: string, column: Column<F>, names: Readonly<Record<string, T>>): T {
      if (Object.hasOwn(names, value)) return names[value]
      wrong(column, `«${value}» non è fra le parole ammesse: ${Object.keys(names).filter(Boolean).join(', ')}`)
      return Object.values(names)[0]
    }
    const named = <T>(column: Column<F>, names: Readonly<Record<string, T>>): T => nameIn(text(column), column, names)

    /** Codici della guida e id, tutti trasformati in id. */
    function idsIn(value: string, column: Column<F>): CatalogId[] {
      return codes(value).map((name) => {
        const id = idOfCode.get(name) ?? name
        if (!known.has(id)) wrong(column, `«${name}» non è nel catalogo`)
        return id
      })
    }
    const ids = (column: Column<F>): CatalogId[] => idsIn(text(column), column)

    /** L'id di una cosa sola. */
    function idIn(value: string, column: Column<F>): CatalogId {
      const found = idsIn(value, column)
      if (found.length !== 1) wrong(column, `«${value}» non è l’id di una voce`)
      return found[0] ?? ''
    }
    const nodeIn = (value: string, column: Column<F>): CatalogId | 'start' => (value === 'partenza' ? 'start' : idIn(value, column))
    const node = (column: Column<F>): CatalogId | 'start' => nodeIn(text(column), column)

    function data<Data>(column: Column<F>, readers: WordReaders<Data>): Partial<Data> {
      const found: Partial<Data> = {}
      for (const [word, value] of words(text(column))) {
        const read = Object.hasOwn(readers, word) ? readers[word] : undefined
        if (!read) wrong(column, `la parola «${word}» non è fra quelle di CA-06`)
        else Object.assign(found, read(value))
      }
      return found
    }
    // queste colonne ci sono in tutti i file
    const [id, it, en, phase] = ['id', 'nome_it', 'nome_en', 'fase'] as Column<F>[]
    const entry: Entry = { id: text(id), name: { it: text(it), en: text(en) }, phase: number(phase) as Phase, line: row[LINE] }
    return { wrong, numberIn, number, nameIn, named, idsIn, ids, idIn, nodeIn, node, data, entry }
  }

  const byId = <E extends Entry>(entries: E[]): E[] => entries.sort((a, b) => (a.id < b.id ? -1 : 1))

  const FURNITURE = byId(files.arredi.rows.map((row): FurnitureModel => {
    const cell = cells('arredi', row)
    const whole = (value: string): number => cell.numberIn(value, 'dati')
    const euro = (value: string): number => cell.numberIn(value, 'dati', 2)
    const medium = (part: Partial<NonNullable<FurnitureData['medium']>>): Partial<FurnitureData> => {
      mediumParts = { ...mediumParts, ...part }
      return { medium: mediumParts as NonNullable<FurnitureData['medium']> }
    }
    let mediumParts: Partial<NonNullable<FurnitureData['medium']>> = {}
    const data = cell.data<FurnitureData & { ring: number }>('dati', {
      'anello': (v) => ({ ring: whole(v) }),
      'su': (v) => ({ standsOn: cell.idsIn(v, 'dati') }),
      'tocca': (v) => ({ mustTouch: cell.idsIn(v, 'dati') }),
      'luce': (v) => ({ clearance: cell.numberIn(v, 'dati', 1) }),
      'ante-girevoli': (v) => ({ swingDoors: shelves(v).map(whole) }),
      'posti': (v) => ({ spots: whole(v) }),
      'terminali': (v) => ({ terminals: whole(v) }),
      'colli': (v) => ({ crates: whole(v) }),
      'prezzo-piano': (v) => ({ pricePerFloor: euro(v) }),
      'cestini': (v) => ({ baskets: whole(v) }),
      'carrelli': (v) => ({ carts: whole(v) }),
      'media-largo': (v) => medium({ width: whole(v) }),
      'media-carrelli': (v) => medium({ carts: whole(v) }),
      'media-prezzo': (v) => medium({ price: euro(v) }),
      'raggio': (v) => ({ lightRadius: whole(v) }),
      'stagione': (v) => ({ season: cell.nameIn(v, 'dati', SEASONS) }),
      'auto': (v) => ({ cars: whole(v) }),
      'moto': (v) => ({ motorcycles: whole(v) }),
      'bici': (v) => ({ bikes: whole(v) }),
      'scena': () => ({ decorOnly: true }),
    })
    const { ring = 1, ...rest } = data
    return {
      ...cell.entry,
      code: row.codice, category: cell.named('categoria', CATEGORIES),
      width: cell.number('largo'), depth: cell.number('profondo'), height: cell.number('alto', 3),
      stands: cell.named('posa', STANDS), customers: cell.named('accesso_clienti', SIDES), staff: cell.named('accesso_addetti', SIDES),
      keeps: cell.named('ambiente', KEEPS_OR_NONE),
      shelves: row.ripiani === '' ? 0 : cell.number('ripiani'), space: row.spazio === '' ? 0 : cell.number('spazio', 2),
      appeal: cell.number('attrattiva'), price: cell.number('prezzo', 2), buildMinutes: cell.number('montaggio_minuti'),
      node: cell.node('nodo'), ring,
      stationOf: row.postazione_di === '' ? null : cell.idIn(row.postazione_di, 'postazione_di'), needsStaff: cell.named('serve_addetto', YES_NO),
      paintable: list(row.parti_colorabili).map((part) => cell.nameIn(part, 'parti_colorabili', paint).name), kit: row.kit,
      data: rest,
    }
  }))

  /** Ciò che un prodotto e un materiale hanno uguale: le colonne di materiali.csv ci sono tutte anche in prodotti.csv. */
  const goods = (row: Row<'materiali'>, cell: ReturnType<typeof cells<'materiali'>>): Goods => ({
    ...cell.entry,
    label: { it: row.etichetta_it, en: row.etichetta_en }, shape: cell.idIn(row.forma, 'forma'), color: cell.named('colore', COLORS),
    keeps: cell.named('ambiente', KEEPS), size: cell.number('ingombro', 2), crate: cell.number('pezzi_collo'), cost: cell.number('costo', 2),
    node: cell.node('nodo'), ring: cell.number('anello'),
  })

  const PRODUCTS = byId(files.prodotti.rows.map((row): ProductModel => {
    const cell = cells('prodotti', row)
    return {
      ...goods(row, cell),
      department: cell.idIn(row.reparto, 'reparto'), price: cell.number('prezzo', 2), demand: cell.named('richiesta', DEMANDS),
      carried: cell.named('trasporto', CARRIED), variant: cell.named('variante', YES_NO), stage: cell.number('tappa'),
      data: cell.data<ProductData>('dati', {
        'simili': (v) => ({ similar: cell.idIn(v, 'dati') }),
        'impulso': () => ({ impulse: true }),
        'misure': (v) => {
          const sizes = v.split('x').map((size) => cell.numberIn(size, 'dati', 1))
          if (sizes.length !== 3) cell.wrong('dati', `«${v}» non sono tre misure`)
          return { measures: [sizes[0], sizes[1], sizes[2]] }
        },
      }),
    }
  }))

  const SUPPLIES = byId(files.materiali.rows.map((row): SupplyModel => ({ ...goods(row, cells('materiali', row)), department: null })))

  const SHAPES = byId(files.forme.rows.map((row): ShapeModel => {
    const cell = cells('forme', row)
    return {
      ...cell.entry,
      measures: [cell.number('larga_cm', 1), cell.number('profonda_cm', 1), cell.number('alta_cm', 1)],
      group: cell.named('gruppo', SHAPE_GROUPS), fitsIn: cell.ids('arredi_adatti'),
    }
  }))

  const DEPARTMENTS = byId(files.reparti.rows.map((row): DepartmentModel => {
    const cell = cells('reparti', row)
    return {
      ...cell.entry,
      stage: cell.number('tappa'), keeps: cell.named('ambiente', KEEPS), suggested: cell.ids('arredo_consigliato'),
      nodes: list(row.nodi).map((node) => cell.nodeIn(node, 'nodi')),
    }
  }))

  const STRUCTURE = byId(files.struttura.rows.map((row): StructurePiece => {
    const cell = cells('struttura', row)
    return {
      ...cell.entry,
      paidBy: list(row.misura).map((unit) => cell.nameIn(unit, 'misura', PAID_BY)),
      // le insegne: quanto sono larghe dipende dal nome (AS-45)
      width: row.largo === '' ? null : cell.number('largo'), depth: row.profondo === '' ? null : cell.number('profondo'),
      price: cell.number('prezzo', 2), node: cell.node('nodo'), ring: cell.number('anello'),
      data: cell.data<StructurePiece['data']>('dati', { 'prezzo-piano': (v) => ({ pricePerFloor: cell.numberIn(v, 'dati', 2) }) }),
    }
  }))

  const TREE_NODES = byId(files.nodi.rows.map((row): TreeNodeModel => {
    const cell = cells('nodi', row)
    return {
      ...cell.entry,
      branch: cell.named('ramo', BRANCHES), row: cell.number('riga'), place: cell.number('posto'), requires: cell.ids('richiede'),
      rings: row.costi.split('+').map((cost, i) => {
        const n = RINGS[i] ?? 5
        const data = cell.data<{ phase: Phase; needs: TreeNodeModel['rings'][number]['needs'] }>(`dati_${n}`, {
          'fase': (v) => ({ phase: cell.numberIn(v, `dati_${n}`) as Phase }),
          'serve': (v) => ({
            needs: v.split(',').map((group) => group.split('/').map((one) => {
              const [node, ring] = one.split(':')
              return { node: cell.idIn(node, `dati_${n}`), ring: ring === undefined ? 1 : cell.numberIn(ring, `dati_${n}`) }
            })),
          }),
        })
        return { cost: cell.numberIn(cost, 'costi'), phase: data.phase ?? cell.entry.phase, opens: cell.ids(`apre_${n}`), needs: data.needs ?? [] }
      }),
    }
  }))

  const ROLES = byId(files.ruoli.rows.map((row): RoleModel => {
    const cell = cells('ruoli', row)
    return { ...cell.entry, kind: cell.named('tipo', ROLE_KINDS), stations: cell.ids('postazione'), node: cell.idIn(row.nodo, 'nodo') }
  }))

  return { catalog: { FURNITURE, PRODUCTS, SUPPLIES, SHAPES, DEPARTMENTS, STRUCTURE, TREE_NODES, ROLES }, problems }
}

/** I ripiani dietro un'anta: `1-2,6-7` sono 1, 2, 6 e 7. */
export function shelves(value: string): string[] {
  return value.split(',').flatMap((part) => {
    const range = /^(\d+)-(\d+)$/.exec(part)
    if (!range) return [part]
    const [from, to] = [Number(range[1]), Number(range[2])]
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => String(from + i))
  })
}
