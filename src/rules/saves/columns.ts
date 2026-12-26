// Le tabelle lunghe si scrivono per colonne, e i nomi una volta sola (docs/tecnica/salvataggi.md, 2): `{ "n": 2, "product*": [0, 1],
// "units": [8, 3] }`. Non c'è un elenco di quali sono: ogni elenco di righe tutte con le stesse chiavi diventa una tabella.
import { canonical } from './canonical'
import { byName, isPlain, unwritable, type Plain } from './plain'

/** La colonna con quante righe sono. Dice anche che quell'oggetto è una tabella: nessun oggetto dello stato può avere questa chiave. */
const COUNT = 'n'
/** In fondo al nome di una colonna: ci sono i posti nell'elenco dei nomi, non i nomi. */
const NAMED = '*'

export interface Folded { readonly names: readonly string[]; readonly state: unknown }

/** Si ferma se trova ciò che un file non sa scrivere: una copia rovinata non deve prendere il posto di quella buona (salvataggi.md, 2). */
export function columns(state: unknown): Folded {
  const names = new Map<string, number>()
  const placeOf = (name: string): number => {
    const known = names.get(name)
    if (known !== undefined) return known
    names.set(name, names.size)
    return names.size - 1
  }
  const free = (key: string): string => {
    if (key === COUNT || key.endsWith(NAMED)) throw new Error(`salvataggi: «${key}» è un nome delle tabelle, nello stato non si può usare`)
    return key
  }
  const fold = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      const keys = sharedKeys(value)
      if (!keys) return Array.from(value, fold)
      const table: Record<string, unknown> = { [COUNT]: value.length }
      for (const key of keys.map(free)) {
        const column = value.map((row: Plain) => row[key])
        if (column.every((cell) => cell === null || typeof cell === 'string')) {
          table[key + NAMED] = column.map((cell) => (typeof cell === 'string' ? placeOf(cell) : null))
        } else table[key] = fold(column)
      }
      return table
    }
    if (isPlain(value)) {
      const object: Record<string, unknown> = {}
      for (const key of Object.keys(value).sort(byName)) object[free(key)] = fold(value[key])
      return object
    }
    const what = unwritable(value)
    if (what === null) return value
    canonical(state)                                                // si ferma anche lei, e dice in quale voce
    throw new Error(`salvataggi: ${what} non si può salvare`)
  }
  const folded = fold(state)
  return { names: [...names.keys()], state: folded }
}

/** Le chiavi di un elenco di oggetti che le hanno tutti uguali; `null` se non è una tabella. */
function sharedKeys(rows: readonly unknown[]): readonly string[] | null {
  const [first] = rows
  if (!isPlain(first)) return null
  const keys = Object.keys(first).sort(byName)
  const same = !rows.includes(undefined) && rows.every((row) => isPlain(row) && Object.keys(row).sort(byName).join() === keys.join())
  return same && keys.length > 0 ? keys : null
}

/** Il contrario di `columns`. */
export function rows({ names, state }: Folded): unknown {
  const open = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(open)
    if (!isPlain(value)) return value
    const keys = Object.keys(value).sort(byName)
    const count = value[COUNT]
    if (typeof count !== 'number') return Object.fromEntries(keys.map((key) => [key, open(value[key])]))
    // le colonne si aprono e si contano prima di fare le righe: un numero sbagliato può dire che sono miliardi
    const columns = keys.filter((key) => key !== COUNT).map((key) => {
      const cells = open(value[key]), named = key.endsWith(NAMED)
      if (!Array.isArray(cells) || cells.length !== count) throw new Error(`salvataggi: la colonna «${key}» non ha ${count} righe`)
      return { name: named ? key.slice(0, -1) : key, cells: named ? cells.map((cell: unknown) => (typeof cell === 'number' ? nameAt(names, cell) : cell)) : cells as unknown[] }
    })
    if (columns.length === 0) throw new Error('salvataggi: una tabella non ha nessuna colonna')
    const table = Array.from({ length: count }, (): Record<string, unknown> => ({}))
    for (const { name, cells } of columns) cells.forEach((cell, row) => { table[row][name] = cell })
    return table
  }
  return open(state)
}
function nameAt(names: readonly string[], place: number): string {
  const name = names[place]
  if (name === undefined) throw new Error(`salvataggi: il nome ${place} non c'è`)
  return name
}
