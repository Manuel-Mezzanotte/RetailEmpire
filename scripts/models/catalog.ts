// Ciò che i controlli leggono dal catalogo: le righe dei CSV e i nomi delle parti che si dipingono. Il catalogo del gioco
// (src/catalog) qui non si usa: questa cartella può leggere solo src/shared (docs/TECNICA.md, 3).
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { PaintNames } from '../../src/shared/models'

export const ROOT = path.resolve(import.meta.dirname, '../..')
export type Row = Readonly<Record<string, string>>

export function table(name: string): Row[] {
  const [head, ...lines] = readFileSync(path.join(ROOT, 'docs/catalogo', `${name}.csv`), 'utf8').trimEnd().split(/\r?\n/).map((line) => line.split(';'))
  return lines.map((cells) => Object.fromEntries(head.map((column, i) => [column, cells[i] ?? ''])))
}

/** La colonna `dati`: parola=valore, separate da uno spazio (CA-06). */
export const words = (row: Row): Map<string, string> => new Map(row.dati.split(' ').filter(Boolean).map((pair) => [pair.split('=')[0], pair.slice(pair.indexOf('=') + 1)]))

export function paintNames(): PaintNames | null {
  const file = path.join(ROOT, 'src/shared/paint-names.json')
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as PaintNames) : null
}

/** Chi ha un file suo perché la forma comune non gli somiglia: un filetto di salmone non è un pesce intero, e una mela rossa non è un'arancia rossa. */
const UNLIKE = new Set(['stools', 'red-wine', 'white-wine', 'sparkling-wine', 'tomato-puree', 'apples', 'pears', 'lemons', 'kiwis', 'oranges', 'melons', 'tomatoes', 'potatoes', 'onions', 'bell-peppers', 'carrots', 'eggplants', 'spinach', 'broccoli', 'salmon', 'sea-bream', 'mussels'])
/** I prodotti che vogliono un file su misura: questi, e quelli la cui forma si allungherebbe più del doppio da un lato solo (modelli.md, 7). */
export function madeToMeasure(phase: number): string[] {
  const shapes = new Map(table('forme').map((row) => [row.id, [row.larga_cm, row.profonda_cm, row.alta_cm].map(Number)]))
  return table('prodotti').filter((row) => Number(row.fase) <= phase).filter((row) => {
    const own = words(row).get('misure')?.split('x').map(Number)
    const shape = shapes.get(row.forma)
    if (UNLIKE.has(row.id)) return true
    if (!own || !shape) return false
    const grows = own.map((size, k) => size / shape[k])
    return Math.max(...grows) / Math.min(...grows) > 2
  }).map((row) => `${row.forma}--${row.id}`)
}

/** I file che servono in una fase, con il nome che hanno in index.json. */
export function wanted(phase: number): string[] {
  const now = (row: Row) => Number(row.fase) <= phase
  return [
    ...table('arredi').filter(now).map((row) => `furniture/${row.codice}`),
    ...table('forme').filter(now).map((row) => `shapes/${row.id}`),
    ...madeToMeasure(phase).map((name) => `shapes/${name}`),
    ...['crate-small', 'crate-medium', 'crate-large'].flatMap((name) => [`shapes/${name}`, `shapes/${name}--open`]),
    'shapes/parcel', ...(phase >= 4 ? ['shapes/crate-bulky'] : []),
    'people', 'building', 'sign', 'outdoor', 'vehicles',
  ]
}

/** I pezzi di building.glb che servono in una fase: da struttura.csv, tranne ciò che il gioco disegna senza un modello. */
export function buildingPieces(phase: number): string[] {
  const noModel = /(^|-)floor$|^(flat-roof|finishes|store-sign.*|lot-.*)$/
  const pieces = table('struttura').filter((row) => Number(row.fase) <= phase).map((row) => row.id.replace('structure-', '')).filter((id) => !noModel.test(id))
  return [...pieces, 'wall-corner']
}
