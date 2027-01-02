// Come si riconosce ciò che arriva da fuori: un file che si riapre (docs/tecnica/salvataggi.md, 3), una mossa (regole.md, 11). Un file
// riletto non è ancora una partita: può mancargli una voce che quando fu scritto non c'era. Una forma dice se un valore è fatto come il
// suo tipo, e se no che cosa non va e dove.
import type { CatalogId } from '../../shared/basics'
import { byName, isPlain, unwritable } from './plain'

/**
 * `null` se il valore è un `T`; se no che cosa non va, con davanti il posto: `.money.balance manca`. Una voce in più in un file vuol dire
 * che lo ha scritto un'altra versione. Con `loose` invece non conta: di una mossa si prende solo ciò che è nostro.
 */
export interface Shape<T> {
  (value: unknown, loose?: boolean): string | null
  /** Non c'è mai. Serve a TypeScript: la forma di un numero non deve passare per quella di «un numero o niente», né il contrario. */
  readonly of?: (value: T) => T
}

const simple = <T>(fits: (value: unknown) => boolean, what: string): Shape<T> => (value) => (fits(value) ? null : ` non è ${what}`)

export const text: Shape<string> = simple((value) => typeof value === 'string', 'un testo')
/** Uno che si salva e torna uguale: nemmeno −0. */
export const whole: Shape<number> = simple((value) => typeof value === 'number' && unwritable(value) === null, 'un numero intero')
/** Una voce che per quella cosa è sempre vuota. */
export const none: Shape<null> = simple((value) => value === null, 'vuoto')
export const flag: Shape<boolean> = simple((value) => typeof value === 'boolean', 'vero o falso')
/** Un numero qualsiasi. Nello stato non ce ne sono: serve a ciò che è della pagina. */
export const measure: Shape<number> = simple(Number.isFinite, 'un numero')
/** Una di queste parole, o di questi numeri. */
export const oneOf = <const Values extends readonly (string | number)[]>(...values: Values): Shape<Values[number]> =>
  simple((value) => values.some((one) => one === value), `fra ${values.join(', ')}`)
/** L'id di una di queste voci del catalogo. Se non c'è più, la partita si romperebbe appena aperta. */
export function named(entries: readonly { readonly id: CatalogId }[]): Shape<CatalogId> {
  const ids = new Set<unknown>(entries.map(({ id }) => id))
  return simple((value) => ids.has(value), 'nel catalogo')
}

export const maybe = <T>(shape: Shape<T>): Shape<T | null> => (value, loose) => (value === null ? null : shape(value, loose))
/** Una voce che in una mossa può non esserci. Nello stato invece ci sono sempre tutte. */
export const optional = <T>(shape: Shape<T>): Shape<T | undefined> => (value, loose) => (value === undefined ? null : shape(value, loose))
export const either = <A, B>(one: Shape<A>, other: Shape<B>): Shape<A | B> => (value, loose) => (one(value, loose) === null ? null : other(value, loose))
/** Una forma, più ciò che deve essere vero fra le sue voci. */
export const such = <T>(shape: Shape<T>, wrong: (value: T) => string | null): Shape<T> => (value, loose) => shape(value, loose) ?? wrong(value as T)

export const list = <Row>(row: Shape<Row>): Shape<Row[]> => (value, loose) => {
  if (!Array.isArray(value)) return ' non è un elenco'
  for (let index = 0; index < value.length; index++) {
    const wrong = row(value[index], loose)
    if (wrong !== null) return `[${index}]${wrong}`
  }
  return null
}
export const pair = <Item>(item: Shape<Item>): Shape<[Item, Item]> => {
  const items = list(item)
  return (value, loose) => items(value, loose) ?? ((value as readonly Item[]).length === 2 ? null : ' non sono due')
}

/** Una cosa che ha più forme: quale sia lo dice la sua voce `kind`. Ce ne vuole una per ogni parola, altrimenti il progetto non si compila. */
export const byKind = <T extends { readonly kind: string }>(parts: { readonly [Kind in T['kind']]: Shape<Extract<T, { readonly kind: Kind }>> }): Shape<T> => byWord('kind', parts)
/** Lo stesso, quando la voce che lo dice è `code`. */
export const byCode = <T extends { readonly code: string }>(parts: { readonly [Code in T['code']]: Shape<Extract<T, { readonly code: Code }>> }): Shape<T> => byWord('code', parts)

function byWord<T>(key: string, parts: object): Shape<T> {
  const shapes = Object.entries(parts as Readonly<Record<string, Shape<unknown>>>).sort(([a], [b]) => byName(a, b))
  return (value, loose) => {
    if (!isPlain(value)) return ' non è un oggetto'
    const found = shapes.find(([word]) => word === value[key])
    return found ? found[1](value, loose) : `.${key} non è fra ${shapes.map(([word]) => word).join(', ')}`
  }
}

/** Per la forma non conta se le regole possono cambiare un elenco, o un elenco di elenchi. Una coppia resta una coppia. */
type Loose<T> = T extends readonly (infer Row)[] ? (number extends T['length'] ? Loose<Row>[] : T) : T
/**
 * Tutte e sole le voci di `T`. L'elenco non si può dimenticare a metà: con una voce in meno, una in più o una di un altro tipo il
 * progetto non si compila.
 */
export type Parts<T> = { readonly [Key in keyof T]-?: Shape<Loose<T[Key]>> }
export function object<T extends object>(parts: Parts<T>): Shape<T> {
  const shapes = Object.entries(parts as Readonly<Record<string, Shape<unknown>>>).sort(([a], [b]) => byName(a, b))
  return (value, loose) => {
    if (!isPlain(value)) return ' non è un oggetto'
    for (const [key, shape] of shapes) {
      const wrong = Object.hasOwn(value, key) ? shape(value[key], loose) : shape(undefined) === null ? null : ' manca'
      if (wrong !== null) return `.${key}${wrong}`
    }
    if (loose) return null
    const extra = Object.keys(value).sort(byName).find((key) => !Object.hasOwn(parts, key))
    return extra === undefined ? null : `.${extra} è di troppo`
  }
}
