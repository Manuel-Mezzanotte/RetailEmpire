// Da una riga scritta nel terminale a un comando: «furniture.buy model=001 place=5,5,sud cost=150». Sono gli stessi comandi del tablet
// (docs/tecnica/formati.md, 2). Quando se ne aggiunge uno, qui TypeScript si ferma finché non si dice come si scrive.
import { FURNITURE, PRODUCTS, STRUCTURE, SUPPLIES } from '../../../src/catalog'
import { lot, type CatalogId, type Cell, type Edge, type Facing, type Place, type Portion } from '../../../src/shared/basics'
import type { Command, IndoorUse, OwnerWork } from '../../../src/shared/commands'

/** Una riga che non si capisce: si dice perché, e la partita non cambia. */
export class NotClear extends Error {}

type Fields<Of> = { readonly [Field in keyof Of]-?: Kind<Of[Field]> }
/** Come si scrive un valore. `says` è l'esempio che si legge nell'aiuto; `optional` se si può anche non scrivere. */
interface Kind<Value> { readonly says: string; readonly read: (text: string) => Value; readonly optional?: true }
const kind = <Value>(says: string, read: (text: string) => Value | undefined): Kind<Value> => ({
  says,
  read(text) {
    const value = read(text)
    if (value === undefined) throw new NotClear(`«${text}» non va bene: si scrive così, ${says}`)
    return value
  },
})
const match = (pattern: RegExp, text: string): string[] | undefined => pattern.exec(text)?.slice(1)
const chosen = <Value>(from: Readonly<Record<string, Value>>, text: string): Value | undefined => (Object.hasOwn(from, text) ? from[text] : undefined)

const FACINGS: Readonly<Record<string, Facing>> = { nord: 0, est: 1, sud: 2, ovest: 3 }
export const FACING_NAMES = Object.keys(FACINGS)
/** Le caselle si contano dall'angolo del lotto di partenza, come negli esempi dei capitoli; il piano, se non è terra, si scrive in fondo. */
const cellFrom = (col: string, row: string, floor = '0'): Cell => lot(Number(col), Number(row), Number(floor))

const yesNo = kind('sì', (text) => chosen({ 'sì': true, 'si': true, 'no': false }, text))
const whole = kind('3', (text) => (/^\d+$/.test(text) ? Number(text) : undefined))
const euros = kind('1,40', (text) => { const m = match(/^(\d+)(?:[.,](\d\d?))?€?$/, text); return m && Number(m[0]) * 100 + Number((m[1] ?? '').padEnd(2, '0')) })
const numbers = kind<readonly number[]>('1,2,3', (text) => (/^\d+(,\d+)*$/.test(text) ? text.split(',').map(Number) : undefined))
const thing = kind('5', (text) => { const m = match(/^#?(\d+)$/, text); return m && Number(m[0]) })
const thingOrNone = kind<number | null>('5', (text) => { const m = match(/^#?(\d+)$/, text); return text === 'niente' ? null : m && Number(m[0]) })
const things = kind<readonly number[]>('5,6', (text) => (/^\d+(,\d+)*$/.test(text) ? text.split(',').map(Number) : undefined))
const cell = kind<Cell>('12,11', (text) => { const m = match(/^(\d+),(\d+)(?:,(\d))?$/, text); return m && cellFrom(m[0], m[1], m[2]) })
const place = kind<Place>('12,11,nord', (text) => {
  const m = match(/^(\d+),(\d+),(nord|est|sud|ovest)(?:,(\d))?$/, text)
  return m && { ...cellFrom(m[0], m[1], m[3]), facing: FACINGS[m[2]] }
})
const edge = kind<Edge>('12,11,nord', (text) => {
  const m = match(/^(\d+),(\d+),(nord|ovest)(?:,(\d))?$/, text)
  return m && { ...cellFrom(m[0], m[1], m[3]), side: m[2] === 'nord' ? 'north' : 'west' }
})
/** Uno spazio qui separa i valori: nel nome si scrive `_`. */
const name = kind('Da_Marta', (text) => text.replaceAll('_', ' '))
const model = kind<CatalogId>('001', (text) => FURNITURE.find(({ id, code }) => id === text || code === text)?.id)
/** Un prodotto, o le buste di carta: si ordinano e si portano come il resto (ME-111). */
const goods = (text: string): CatalogId | undefined => [...PRODUCTS, ...SUPPLIES].find(({ id }) => id === text)?.id
const product = kind<CatalogId>('spaghetti', goods)
const productOrNone = kind<CatalogId | null>('spaghetti', (text) => (text === 'niente' ? null : goods(text)))
const piece = kind<CatalogId>('structure-wall', (text) => STRUCTURE.find(({ id }) => id === text || id === `structure-${text}`)?.id)
const lines = kind('spaghetti:2,rice:1', (text) => {
  const all = text.split(',').map((line) => match(/^([a-z-]+):(\d+)$/, line))
  return all.every((line) => line !== undefined && goods(line[0]) !== undefined) ? all.map((line) => ({ product: line![0], crates: Number(line![1]) })) : undefined
})
const indoors: Readonly<Record<string, IndoorUse>> = { sala: 'sales', retro: 'back' }
const use = kind<IndoorUse>('retro', (text) => chosen(indoors, text))
/** Una stanza che c'è, con il suo numero, o una nuova di quell'uso. */
const roomOrUse = kind<number | IndoorUse>('2', (text) => (/^\d+$/.test(text) ? Number(text) : chosen(indoors, text)))
const portion = kind<Portion>('3', (text) => chosen({ 1: 1, 3: 3, 6: 6 } as const, text))
const before = kind<0 | 30 | 60 | 180>('30', (text) => chosen({ 0: 0, 30: 30, 60: 60, 180: 180 } as const, text))
const tint = kind<number | null>('27', (text) => (text === 'niente' ? null : /^\d+$/.test(text) ? Number(text) : undefined))
/** Ciò che è troppo lungo per una riga: si scrive come nei formati, in JSON e senza spazi. */
const json = <Value>(says: string): Kind<Value> => kind(says, (text) => {
  try {
    return JSON.parse(text) as Value
  } catch (why) {
    throw new NotClear(`«${text}» non è JSON: ${String(why)}`)
  }
})

type CommandOf<Name extends Command['do']> = Extract<Command, { do: Name }>
type WorkOf<Name extends OwnerWork['kind']> = Extract<OwnerWork, { kind: Name }>

const WORKS: { readonly [Name in OwnerWork['kind']]: Fields<Omit<WorkOf<Name>, 'kind'>> } = {
  build: { furniture: thing }, restock: { furniture: thing, shelves: numbers }, restockProduct: { product }, takeBack: { furniture: thing, shelves: numbers },
  putBack: {}, store: {}, serve: { station: thing },
}
/** `owner.work` si scrive con il lavoro subito dopo: «owner.work restock furniture=5 shelves=1,2». */
const COMMANDS: { readonly [Name in Exclude<Command['do'], 'owner.work'>]: Fields<Omit<CommandOf<Name>, 'do'>> } = {
  'time.pause': { on: yesNo }, 'time.skip': { before },
  'shop.open': {}, 'shop.close': {}, 'shop.hours': { week: json('[[{"from":480,"to":1200}],…]') }, 'shop.name': { name }, 'shop.colors': { main: whole, second: whole },
  'furniture.buy': { model, place, cost: euros }, 'furniture.move': { furniture: thing, place }, 'furniture.sell': { furniture: thing, value: euros },
  'wall.put': { piece, at: edge, cost: euros, value: euros }, 'wall.move': { from: edge, to: edge, becomes: { ...use, optional: true } }, 'wall.remove': { at: edge, value: euros, becomes: { ...use, optional: true } },
  'furniture.replace': { furniture: thing, model, place, cost: euros, value: euros },
  'lot.buy': { lot: whole, cost: euros }, 'room.use': { room: whole, use }, 'dock.move': { place }, 'truckWay.remove': {},
  'building.grow': { portion, at: cell, room: roomOrUse, cost: euros, value: euros }, 'building.shrink': { portion, at: cell, value: euros },
  'paint': { spots: json('[{"floor":{"col":60,"row":77,"floor":0}}]'), tint },
  'goods.order': { lines, cost: euros }, 'shelf.assign': { furniture: thing, shelves: numbers, product: productOrNone }, 'price.set': { product, price: euros },
  'stock.limits': { product, min: whole, max: whole },
  'owner.go': { to: cell }, 'owner.stop': {}, 'owner.sort': { task: thing, before: thingOrNone }, 'owner.drop': { task: thing },
  'notice.read': { notices: things },
}

function readFields(what: string, fields: Readonly<Record<string, Kind<unknown>>>, words: readonly string[]): Record<string, unknown> {
  const given = new Map(words.map((word) => {
    const at = word.indexOf('=')
    if (at < 1) throw new NotClear(`«${word}» non si capisce: dopo ${what} si scrive nome=valore`)
    return [word.slice(0, at), word.slice(at + 1)] as const
  }))
  for (const name of given.keys()) if (!Object.hasOwn(fields, name)) throw new NotClear(`${what} non ha «${name}». Si scrive così: ${usage(what, fields)}`)
  const missing = Object.keys(fields).filter((name) => !given.has(name) && !fields[name].optional)
  if (missing.length) throw new NotClear(`manca ${missing.join(' e ')}. Si scrive così: ${usage(what, fields)}`)
  return Object.fromEntries(Object.entries(fields).flatMap(([name, { read }]) => (given.has(name) ? [[name, read(given.get(name)!)]] : [])))
}
const usage = (what: string, fields: Readonly<Record<string, Kind<unknown>>>): string => [what, ...Object.entries(fields).map(([name, { says, optional }]) => (optional ? `[${name}=${says}]` : `${name}=${says}`))].join(' ')

/** Tutti i comandi, con un esempio per ogni valore. */
export const USAGES: readonly string[] = [
  ...Object.entries(COMMANDS).map(([name, fields]) => usage(name, fields)), ...Object.entries(WORKS).map(([name, fields]) => usage(`owner.work ${name}`, fields)),
]

/** Il comando scritto in una riga. Se non si capisce lancia `NotClear`. */
export function readCommand(line: string): Command {
  const [name, ...rest] = line.trim().split(/\s+/)
  if (name === 'owner.work') {
    const [work = '', ...words] = rest
    if (!Object.hasOwn(WORKS, work)) throw new NotClear(`«${work}» non è un lavoro: ${Object.keys(WORKS).join(', ')}`)
    return { do: 'owner.work', work: { kind: work, ...readFields(`owner.work ${work}`, WORKS[work as OwnerWork['kind']], words) } as OwnerWork }
  }
  if (!Object.hasOwn(COMMANDS, name)) throw new NotClear(`«${name}» non c’è. Con «aiuto» si leggono tutti i comandi`)
  return { do: name, ...readFields(name, COMMANDS[name as keyof typeof COMMANDS], rest) } as Command
}
